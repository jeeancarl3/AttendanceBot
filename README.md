# AttendBot — Discord Attendance Bot

## Point Rules
- **Kruma `!present`** — Hitter/Killer: 20 pts · Full Support/Tanker: 25 pts (once per day)
- **FW `!FWPresent`** — 4,200 pts ÷ number of people who checked in that day (once per day)

---

## Setup (5 minutes)

### 1. Install Node.js
Download from https://nodejs.org (v18 or higher)

### 2. Install dependencies
```bash
npm install
```

### 3. Add your bot token
Create a file named `.env` in this folder:
```
BOT_TOKEN=paste_your_token_here
```
Get your token from https://discord.com/developers/applications → your app → Bot → Reset Token

### 4. Enable Message Content Intent
In the Discord Developer Portal → your app → Bot → enable **Message Content Intent**

### 5. Run the bot
```bash
node index.js
```
You should see: `✅ Logged in as AttendBot#1234`

---

## Commands

| Command | Who | Description |
|---|---|---|
| `!present` | Members | Kruma check-in (+role pts) |
| `!FWPresent` | Members | FW check-in (pool split) |
| `!points` | Members | View your Kruma + FW pts separately |
| `!setrole [role]` | Kruma members | Set your role (hitter/support/tank) |
| `!leaderboard` or `!lb` | Anyone | Top 10 leaderboard |
| `!help` | Anyone | Show all commands |
| `!addkruma @user` | Admin | Register a Kruma member |
| `!addfw @user` | Admin | Register an FW member |
| `!removepoints @user kruma/fw [amount]` | Admin | Deduct points |

### Valid roles for !setrole
- `hitter` or `killer` → 20 pts/session
- `support` or `fullsupport` → 25 pts/session
- `tank` or `tanker` → 25 pts/session

---

## Hosting 24/7 (free)

### Option A — Railway.app
1. Go to https://railway.app and sign up
2. Click **New Project → Deploy from GitHub Repo**
3. Push this folder to a GitHub repo first, then connect it
4. Add environment variable: `BOT_TOKEN = your_token`
5. Done — it runs forever for free

### Option B — Replit
1. Go to https://replit.com → New Repl → Node.js
2. Upload these files
3. Add `BOT_TOKEN` in the Secrets tab
4. Click Run

### Option C — Your PC (for testing only)
Just run `node index.js` — bot goes offline when you close the terminal.

---

## Data Storage
Points are saved in `data.json` automatically. Back this file up regularly — it contains all member points.
