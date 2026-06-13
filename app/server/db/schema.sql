-- World Cup Pool Database Schema
-- Designed to be compatible with PostgreSQL for future migration

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  group_name TEXT NOT NULL,
  value INTEGER NOT NULL,
  flag_code TEXT NOT NULL,
  confederation TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bets (
  id TEXT PRIMARY KEY,
  alias TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  total_value INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bet_teams (
  id TEXT PRIMARY KEY,
  bet_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  FOREIGN KEY (bet_id) REFERENCES bets(id) ON DELETE CASCADE,
  FOREIGN KEY (team_id) REFERENCES teams(id),
  UNIQUE(bet_id, team_id)
);

CREATE TABLE IF NOT EXISTS team_results (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL UNIQUE,
  tournament_stage TEXT NOT NULL DEFAULT 'group',
  points INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  goals_scored INTEGER NOT NULL DEFAULT 0,
  goals_conceded INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (team_id) REFERENCES teams(id)
);
