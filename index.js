const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const DATA_FILE = path.join(__dirname, 'data.json');
const FW_POOL = 4200;

// ─── Kruma points per role ───────────────────────────────────────────────────
const KRUMA_ROLE_POINTS = {
  hitter: 20,
  killer: 20,
  support: 25,
  fullsupport: 25,
  tank: 25,
  tanker: 25,
};

// ─── Data helpers ─────────────────────────────────────────────────────────────
function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    return { members: {}, fwSession: { date: null, presentIds: [] } };
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function getMember(data, userId, username) {
  if (!data.members[userId]) {
    data.members[userId] = {
      username,
      krumaRole: null,
      krumaPoints: 0,
      fwPoints: 0,
      fwAttendCount: 0,
      isKruma: false,
      isFW: false,
      lastKruma: null,
      lastFW: null,
    };
  }
  return data.members[userId];
}

function getRolePts(role) {
  return KRUMA_ROLE_POINTS[role?.toLowerCase()] ?? 20;
}

function fwSharePerPerson(presentCount) {
  if (presentCount === 0) return 0;
  return Math.round(FW_POOL / presentCount);
}

function recalcFWPoints(data) {
  const share = fwSharePerPerson(data.fwSession.presentIds.length);
  for (const uid of data.fwSession.presentIds) {
    if (data.members[uid]) {
      data.members[uid].fwPoints = data.members[uid].fwAttendCount * share;
    }
  }
}

function roleLabel(role) {
  if (!role) return 'None (use !setrole)';
  return role.charAt(0).toUpperCase() + role.slice(1);
}

// ─── Bot ready ────────────────────────────────────────────────────────────────
client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

// ─── Message handler ──────────────────────────────────────────────────────────
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  const data = loadData();
  const today = getToday();
  const userId = message.author.id;
  const username = message.author.username;
  const member = getMember(data, userId, username);
  const content = message.content.trim();
  const cmd = content.toLowerCase();

  // Reset FW session if it's a new day
  if (data.fwSession.date !== today) {
    data.fwSession = { date: today, presentIds: [] };
  }

  // ── !present (Kruma) ───────────────────────────────────────────────────────
  if (cmd === '!present') {
    if (!member.isKruma) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ED4245')
          .setTitle('❌ Not Authorized')
          .setDescription(`You are not registered as a Kruma member.\nAsk an admin to run \`!addkruma @${username}\`.`)
        ],
      });
    }

    if (member.lastKruma === today) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#FEE75C')
          .setTitle('⚠️ Already Checked In')
          .setDescription('You already checked in for Kruma today. Come back tomorrow!')
          .addFields(
            { name: '🟣 Kruma Points', value: `${member.krumaPoints} pts`, inline: true },
            { name: '📅 Date', value: today, inline: true },
          )
        ],
      });
    }

    if (!member.krumaRole) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#FEE75C')
          .setTitle('⚠️ No Role Set')
          .setDescription('You need a Kruma role before checking in.\nUse `!setrole hitter`, `!setrole support`, or `!setrole tank`.')
        ],
      });
    }

    member.lastKruma = today;
    const pts = getRolePts(member.krumaRole);
    member.krumaPoints += pts;
    saveData(data);

    return message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#8B5CF6')
        .setTitle('✅ Kruma Attendance Recorded')
        .setDescription(`Role: **${roleLabel(member.krumaRole)}** — **+${pts} pts** awarded`)
        .addFields(
          { name: '🟣 Kruma Points', value: `**${member.krumaPoints} pts** (+${pts})`, inline: true },
          { name: '📅 Date', value: today, inline: true },
          { name: '⏰ Time', value: new Date().toLocaleTimeString(), inline: true },
        )
        .setFooter({ text: 'Hitter/Killer = 20 pts · Support/Tank = 25 pts' })
      ],
    });
  }

  // ── !FWPresent ─────────────────────────────────────────────────────────────
  if (cmd === '!fwpresent') {
    if (!member.isFW) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ED4245')
          .setTitle('❌ Not Authorized')
          .setDescription(`You are not registered as an FW member.\nAsk an admin to run \`!addfw @${username}\`.`)
        ],
      });
    }

    if (member.lastFW === today) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#FEE75C')
          .setTitle('⚠️ Already Checked In')
          .setDescription('You already checked in for FW today. Come back tomorrow!')
          .addFields(
            { name: '🔵 FW Points', value: `${member.fwPoints} pts`, inline: true },
            { name: '📅 Date', value: today, inline: true },
          )
        ],
      });
    }

    member.lastFW = today;
    member.fwAttendCount += 1;
    if (!data.fwSession.presentIds.includes(userId)) {
      data.fwSession.presentIds.push(userId);
    }

    recalcFWPoints(data);
    saveData(data);

    const presentCount = data.fwSession.presentIds.length;
    const share = fwSharePerPerson(presentCount);
    const presentNames = data.fwSession.presentIds
      .map(id => data.members[id]?.username || id)
      .join(', ');

    return message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#06B6D4')
        .setTitle('✅ FW Attendance Recorded')
        .setDescription(`Pool of **${FW_POOL.toLocaleString()} pts** split among **${presentCount}** attendee${presentCount > 1 ? 's' : ''}`)
        .addFields(
          { name: '🔵 Your FW Points', value: `**${member.fwPoints.toLocaleString()} pts**`, inline: true },
          { name: '💰 Points per Person', value: `${share.toLocaleString()} pts`, inline: true },
          { name: '👥 Attendees', value: `${presentCount}`, inline: true },
          { name: '📅 Date', value: today, inline: true },
        )
        .setFooter({ text: `Present: ${presentNames}` })
      ],
    });
  }

  // ── !points ────────────────────────────────────────────────────────────────
  if (cmd === '!points') {
    const krumaToday = member.lastKruma === today ? '✅ Checked In' : '❌ Not yet';
    const fwToday = member.lastFW === today ? '✅ Checked In' : '❌ Not yet';
    const presentCount = data.fwSession.presentIds.length;
    const share = fwSharePerPerson(presentCount);
    const fwNote = presentCount > 0
      ? `FW pool today: ${FW_POOL.toLocaleString()} ÷ ${presentCount} = **${share.toLocaleString()} pts/person**`
      : 'No FW check-ins today yet.';

    return message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#F59E0B')
        .setTitle(`📊 ${username}'s Points`)
        .addFields(
          { name: '🟣 Kruma Role', value: `${roleLabel(member.krumaRole)} · ${getRolePts(member.krumaRole)} pts/session`, inline: false },
          { name: '🟣 Kruma Points', value: `**${member.krumaPoints.toLocaleString()} pts**`, inline: true },
          { name: '🔵 FW Points', value: `**${member.fwPoints.toLocaleString()} pts**`, inline: true },
          { name: '🏅 Total Points', value: `**${(member.krumaPoints + member.fwPoints).toLocaleString()} pts**`, inline: true },
          { name: '📅 Kruma Today', value: krumaToday, inline: true },
          { name: '📅 FW Today', value: fwToday, inline: true },
        )
        .setFooter({ text: fwNote })
      ],
    });
  }

  // ── !setrole ───────────────────────────────────────────────────────────────
  if (cmd.startsWith('!setrole ')) {
    const role = cmd.replace('!setrole ', '').trim();
    const valid = Object.keys(KRUMA_ROLE_POINTS);
    if (!valid.includes(role)) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ED4245')
          .setTitle('❌ Invalid Role')
          .setDescription(`Valid roles: \`hitter\`, \`killer\`, \`support\`, \`fullsupport\`, \`tank\`, \`tanker\``)
        ],
      });
    }
    if (!member.isKruma) {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setColor('#ED4245')
          .setTitle('❌ Not a Kruma Member')
          .setDescription('Role assignment is only for Kruma members.')
        ],
      });
    }
    member.krumaRole = role;
    saveData(data);
    return message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#8B5CF6')
        .setTitle('✅ Role Updated')
        .setDescription(`Your Kruma role is now **${roleLabel(role)}**`)
        .addFields({ name: 'Points per session', value: `${getRolePts(role)} pts`, inline: true })
      ],
    });
  }

  // ── !leaderboard ───────────────────────────────────────────────────────────
  if (cmd === '!leaderboard' || cmd === '!lb') {
    const sorted = Object.values(data.members)
      .sort((a, b) => (b.krumaPoints + b.fwPoints) - (a.krumaPoints + a.fwPoints))
      .slice(0, 10);

    const medals = ['🥇', '🥈', '🥉'];
    const lines = sorted.map((m, i) =>
      `${medals[i] || `${i + 1}.`} **${m.username}** — 🟣 ${m.krumaPoints} K pts · 🔵 ${m.fwPoints} FW pts`
    ).join('\n');

    const presentCount = data.fwSession.presentIds.length;
    return message.channel.send({
      embeds: [new EmbedBuilder()
        .setColor('#F59E0B')
        .setTitle('🏆 Attendance Leaderboard')
        .setDescription(lines || 'No data yet.')
        .setFooter({ text: `FW Pool: ${FW_POOL.toLocaleString()} pts ÷ ${presentCount} attendees today` })
      ],
    });
  }

  // ── Admin: !addkruma @user ─────────────────────────────────────────────────
  if (cmd.startsWith('!addkruma')) {
    if (!message.member.permissions.has('ManageRoles')) {
      return message.reply('❌ You need **Manage Roles** permission to use this command.');
    }
    const target = message.mentions.users.first();
    if (!target) return message.reply('Usage: `!addkruma @user`');
    const tm = getMember(data, target.id, target.username);
    tm.isKruma = true;
    saveData(data);
    return message.reply(`✅ **${target.username}** added to Kruma team.`);
  }

  // ── Admin: !addfw @user ────────────────────────────────────────────────────
  if (cmd.startsWith('!addfw')) {
    if (!message.member.permissions.has('ManageRoles')) {
      return message.reply('❌ You need **Manage Roles** permission to use this command.');
    }
    const target = message.mentions.users.first();
    if (!target) return message.reply('Usage: `!addfw @user`');
    const tm = getMember(data, target.id, target.username);
    tm.isFW = true;
    saveData(data);
    return message.reply(`✅ **${target.username}** added to FW team.`);
  }

  // ── Admin: !removepoints @user kruma/fw [amount] ───────────────────────────
  if (cmd.startsWith('!removepoints')) {
    if (!message.member.permissions.has('ManageRoles')) {
      return message.reply('❌ You need **Manage Roles** permission.');
    }
    const parts = content.split(/\s+/);
    const target = message.mentions.users.first();
    const type = parts[2]?.toLowerCase();
    const amount = parseInt(parts[3]);
    if (!target || !['kruma','fw'].includes(type) || isNaN(amount)) {
      return message.reply('Usage: `!removepoints @user kruma/fw [amount]`');
    }
    const tm = getMember(data, target.id, target.username);
    if (type === 'kruma') tm.krumaPoints = Math.max(0, tm.krumaPoints - amount);
    else tm.fwPoints = Math.max(0, tm.fwPoints - amount);
    saveData(data);
    return message.reply(`✅ Removed **${amount} ${type.toUpperCase()} pts** from **${target.username}**.`);
  }

  // ── !help ──────────────────────────────────────────────────────────────────
  if (cmd === '!help') {
    return message.reply({
      embeds: [new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle('📋 AttendBot Commands')
        .addFields(
          { name: '!present', value: 'Check in for Kruma (role-based pts)', inline: true },
          { name: '!FWPresent', value: 'Check in for FW (pool split)', inline: true },
          { name: '!points', value: 'View your Kruma + FW pts', inline: true },
          { name: '!setrole [role]', value: 'Set Kruma role\n`hitter` `killer` `support` `fullsupport` `tank` `tanker`', inline: false },
          { name: '!leaderboard', value: 'Show top 10 members', inline: true },
          { name: '!lb', value: 'Shortcut for !leaderboard', inline: true },
          { name: '─ Admin ─', value: '`!addkruma @user` · `!addfw @user`\n`!removepoints @user kruma/fw [amount]`', inline: false },
        )
        .setFooter({ text: 'Kruma: Hitter/Killer=20pts · Support/Tank=25pts | FW: 4,200pts ÷ attendees' })
      ],
    });
  }
});

client.login(process.env.BOT_TOKEN);
