# ⚽ World Cup Pool 2026

A retro football manager-style World Cup pool application.

## Quick Start

```bash
# Install dependencies
npm install

# Start the server
npm start
```

Then open **http://localhost:3000** in your browser.

## Development (auto-restart)

```bash
npm run dev
```

## How to Play

1. Go to **BET** — select national teams totaling exactly **70 points**
2. Save your bet with a unique alias (no login needed)
3. Use **MY BET** to find your bet with your alias
4. Check the **RANKING** to see where you stand

## Architecture

```
app/
├── public/           # Frontend SPA (HTML + CSS + JS)
│   ├── index.html
│   ├── styles/
│   └── js/
│       ├── api.js        # REST client
│       ├── state.js      # App state manager
│       ├── components.js # Shared UI components
│       ├── app.js        # Router & init
│       └── screens/      # One file per screen
├── server/
│   ├── index.js          # Express server
│   ├── db/
│   │   ├── init.js       # DB init (sql.js / SQLite)
│   │   ├── schema.sql    # SQL schema reference
│   │   └── teams-data.js # Seed data
│   └── routes/
│       ├── teams.js      # GET /api/teams
│       └── bets.js       # GET/POST /api/bets
└── data/
    └── pool.db           # SQLite database (auto-created)
```

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite via sql.js (no native compilation needed)
- **Frontend**: Vanilla HTML/CSS/JS — no framework
- **Fonts**: Press Start 2P (retro headers) + Inter (body)
- **Flags**: flag-icons CSS library

## Future: AWS Deployment

The architecture is structured for easy migration to AWS:

| Current | AWS Equivalent |
|---------|---------------|
| Express | API Gateway + Lambda |
| SQLite  | RDS PostgreSQL |
| Static files | S3 + CloudFront |
| npm start | Scheduled EventBridge jobs for score updates |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/teams` | All teams with values |
| GET | `/api/teams/:id` | Single team |
| GET | `/api/bets/ranking` | Ranking (all bets, sorted by score) |
| GET | `/api/bets/:alias` | Get bet by alias |
| POST | `/api/bets` | Create a new bet |
| GET | `/api/health` | Health check |
