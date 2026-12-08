import type { UIMessage } from "ai"

import { db } from "./db"

// Chat IDs come from the URL and the request body: treat them as opaque
// tokens and reject anything else.
export const CHAT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export type ChatSummary = {
  id: string
  title: string
  updatedAt: number
}

export function loadChat(chatId: string): UIMessage[] {
  const rows = db
    .prepare(
      "SELECT message FROM messages WHERE chat_id = ? ORDER BY position"
    )
    .all(chatId) as { message: string }[]
  return rows.map((row) => JSON.parse(row.message) as UIMessage)
}

// Replaces the stored history of a chat with `messages`, creating the chat on
// its first save. Runs in one transaction, so a crash never leaves half a
// history behind.
export function saveChat(chatId: string, messages: UIMessage[]) {
  const now = Date.now()
  db.exec("BEGIN")
  try {
    db.prepare(
      `INSERT INTO chats (id, title, created_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET updated_at = excluded.updated_at`
    ).run(chatId, titleFrom(messages), now, now)

    db.prepare("DELETE FROM messages WHERE chat_id = ?").run(chatId)
    const insert = db.prepare(
      "INSERT INTO messages (id, chat_id, position, role, message) VALUES (?, ?, ?, ?, ?)"
    )
    messages.forEach((message, position) => {
      insert.run(
        message.id,
        chatId,
        position,
        message.role,
        JSON.stringify(message)
      )
    })
    db.exec("COMMIT")
  } catch (error) {
    db.exec("ROLLBACK")
    throw error
  }
}

export function listChats(limit = 30): ChatSummary[] {
  return db
    .prepare(
      `SELECT id, title, updated_at AS updatedAt
       FROM chats ORDER BY updated_at DESC LIMIT ?`
    )
    .all(limit) as ChatSummary[]
}

// The first user message, cut to one short line.
function titleFrom(messages: UIMessage[]) {
  const firstUser = messages.find((m) => m.role === "user")
  const text = firstUser ? textOf(firstUser).replace(/\s+/g, " ").trim() : ""
  if (!text) return "New chat"
  return text.length > 60 ? `${text.slice(0, 57)}...` : text
}

export function textOf(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
}
