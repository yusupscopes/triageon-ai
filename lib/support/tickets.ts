import { db } from "@/lib/chat/db"
import type { URGENCIES } from "@/lib/triage/schema"

export type Ticket = {
  ticketId: string
  summary: string
  urgency: (typeof URGENCIES)[number]
  orderId: string | null
  status: "open"
}

export function createTicket(input: {
  chatId: string
  summary: string
  urgency: Ticket["urgency"]
  orderId?: string
}): Ticket {
  const result = db
    .prepare(
      `INSERT INTO tickets (chat_id, summary, urgency, order_id, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      input.chatId,
      input.summary,
      input.urgency,
      input.orderId ?? null,
      Date.now()
    )

  return {
    ticketId: `T-${String(result.lastInsertRowid).padStart(5, "0")}`,
    summary: input.summary,
    urgency: input.urgency,
    orderId: input.orderId ?? null,
    status: "open",
  }
}
