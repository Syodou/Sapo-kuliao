import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

const DB_PATH = path.resolve(process.cwd(), 'data', 'bot.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,          -- twitter user id
  username TEXT NOT NULL,       -- lowercase without @
  display_name TEXT,
  last_tweet_id TEXT            -- para deduplicar/polling
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);

CREATE TABLE IF NOT EXISTS subscriptions (
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  account_id TEXT NOT NULL,         -- fk -> accounts.id
  include_retweets INTEGER NOT NULL DEFAULT 0,
  include_replies  INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  PRIMARY KEY (guild_id, channel_id, account_id)
);

CREATE TABLE IF NOT EXISTS settings (
  guild_id TEXT PRIMARY KEY,
  fetch_interval_sec INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cache_usernames (
  username TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  cached_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);
`);

export const Store = {
  upsertAccount({ id, username, display_name }) {
    db.prepare(`
      INSERT INTO accounts(id, username, display_name)
      VALUES(@id, @username, @display_name)
      ON CONFLICT(id) DO UPDATE SET
        username=excluded.username,
        display_name=COALESCE(excluded.display_name, accounts.display_name)
    `).run({ id, username: username.toLowerCase(), display_name });
  },

  setAccountLastTweet(id, lastTweetId) {
    db.prepare(`UPDATE accounts SET last_tweet_id=? WHERE id=?`).run(lastTweetId, id);
  },

  getAccountByUsername(username) {
    return db.prepare(`SELECT * FROM accounts WHERE username=?`).get(username.toLowerCase());
  },

  getAccountById(id) {
    return db.prepare(`SELECT * FROM accounts WHERE id=?`).get(id);
  },

  listAccounts() {
    return db.prepare(`SELECT * FROM accounts`).all();
  },

  cacheUsername(username, account_id) {
    db.prepare(`
      INSERT INTO cache_usernames(username, account_id)
      VALUES(?,?)
      ON CONFLICT(username) DO UPDATE SET account_id=excluded.account_id, cached_at=strftime('%s','now')
    `).run(username.toLowerCase(), account_id);
  },

  getCachedUsername(username) {
    return db.prepare(`SELECT * FROM cache_usernames WHERE username=?`).get(username.toLowerCase());
  },

  subscribe({ guild_id, channel_id, account_id, include_retweets, include_replies }) {
    db.prepare(`
      INSERT OR REPLACE INTO subscriptions(guild_id, channel_id, account_id, include_retweets, include_replies)
      VALUES(@guild_id, @channel_id, @account_id, @include_retweets, @include_replies)
    `).run({ guild_id, channel_id, account_id, include_retweets: include_retweets ? 1 : 0, include_replies: include_replies ? 1 : 0 });
  },

  unsubscribe({ guild_id, channel_id, account_id }) {
    db.prepare(`DELETE FROM subscriptions WHERE guild_id=? AND channel_id=? AND account_id=?`).run(guild_id, channel_id, account_id);
  },

  listSubscriptionsByGuild(guild_id) {
    return db.prepare(`
      SELECT s.*, a.username, a.display_name
      FROM subscriptions s
      JOIN accounts a ON a.id = s.account_id
      WHERE s.guild_id=?
      ORDER BY a.username ASC
    `).all(guild_id);
  },

  listSubscriptions() {
    return db.prepare(`SELECT * FROM subscriptions`).all();
  },

  getGuildFetchInterval(guild_id, fallback) {
    const row = db.prepare(`SELECT fetch_interval_sec FROM settings WHERE guild_id=?`).get(guild_id);
    return row?.fetch_interval_sec ?? fallback;
  },

  setGuildFetchInterval(guild_id, secs) {
    db.prepare(`
      INSERT INTO settings(guild_id, fetch_interval_sec)
      VALUES(?,?)
      ON CONFLICT(guild_id) DO UPDATE SET fetch_interval_sec=excluded.fetch_interval_sec
    `).run(guild_id, secs);
  }
};
