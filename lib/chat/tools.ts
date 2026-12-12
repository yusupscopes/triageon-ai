import { tool, type InferUITools, type UIMessage } from "ai"
import { z } from "zod"

import { findOrder } from "@/lib/support/orders"
import { createTicket } from "@/lib/support/tickets"
import { URGENCIES } from "@/lib/triage/schema"

// Order numbers are 4 to 8 digits. The model sometimes adds a "#" or
// spaces, so those are stripped before checking the format.
const OrderId = z
  .string()
  .transform((value) => value.replace(/[#\s]/g, ""))
  .pipe(z.string().regex(/^\d{4,8}$/, "Order numbers are 4 to 8 digits"))

// The tools the support assistant can call. Names, descriptions, and field
// descriptions are prompts: the model reads them to decide when and how to
// call each tool. The chat ID comes from the server, never from the model.
export function createChatTools({ chatId }: { chatId: string }) {
  return {
    lookupOrder: tool({
      description:
        "Look up one order by its order number to get its status, items, total, shipping carrier, tracking number, and delivery dates. Call this only when the customer has given an order number in the conversation. Never guess or invent an order number.",
      inputSchema: z.object({
        orderId: OrderId.describe(
          'The order number exactly as the customer gave it, e.g. "4411"'
        ),
      }),
      execute: async ({ orderId }) => {
        const order = findOrder(orderId)
        return order
          ? { found: true as const, order }
          : { found: false as const, orderId }
      },
    }),

    createTicket: tool({
      description:
        "Open a support ticket so a human agent follows up. Use it when the customer's problem needs a person to act (a refund, a wrong or double charge, a damaged, missing, or wrong item, a locked account) or when the customer asks for a human. Do not use it for questions you can answer yourself. The customer is asked to confirm before the ticket is created.",
      inputSchema: z.object({
        summary: z
          .string()
          .min(10)
          .max(300)
          .describe(
            "One or two plain English sentences an agent can act on: what happened, with order numbers, amounts, and dates the customer gave. Do not invent facts."
          ),
        urgency: z
          .enum(URGENCIES)
          .describe(
            "high: the customer is blocked, was charged in error, or the account may be compromised. medium: something is wrong or late but the customer is not blocked. low: questions and feedback."
          ),
        orderId: OrderId.optional().describe(
          "The related order number, if the customer gave one"
        ),
      }),
      execute: async ({ summary, urgency, orderId }) =>
        createTicket({ chatId, summary, urgency, orderId }),
    }),
  }
}

export type ChatTools = ReturnType<typeof createChatTools>

// The UI message type for this chat, with typed tool parts such as
// "tool-lookupOrder" and "tool-createTicket".
export type ChatMessage = UIMessage<never, never, InferUITools<ChatTools>>
