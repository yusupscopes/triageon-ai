import { mkdirSync } from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

// One SQLite file for local development, using Node's built-in driver, so
// there is no native package to install and no server to run. Swap this file
// for a Postgres client when the app is deployed.
const DB_PATH =
  process.env.CHAT_DB_PATH ??
  path.join(process.cwd(), ".data", "triageon.sqlite")

function open() {
  mkdirSync(path.dirname(DB_PATH), { recursive: true })
  const db = new DatabaseSync(DB_PATH)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS chats (
      id         TEXT PRIMARY KEY,
      title      TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- One row per UI message, stored as JSON in the AI SDK's UIMessage
    -- format so a reload renders exactly what was streamed.
    CREATE TABLE IF NOT EXISTS messages (
      id       TEXT NOT NULL,
      chat_id  TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      role     TEXT NOT NULL,
      message  TEXT NOT NULL,
      PRIMARY KEY (chat_id, id)
    );

    CREATE INDEX IF NOT EXISTS messages_by_chat
      ON messages (chat_id, position);

    -- Support tickets the assistant opened after the customer confirmed.
    CREATE TABLE IF NOT EXISTS tickets (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id    TEXT NOT NULL,
      summary    TEXT NOT NULL,
      urgency    TEXT NOT NULL,
      order_id   TEXT,
      status     TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL
    );
  `)
  return db
}

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as unknown as { chatDb?: DatabaseSync }

export const db = globalForDb.chatDb ?? open()

if (process.env.NODE_ENV !== "production") globalForDb.chatDb = db
