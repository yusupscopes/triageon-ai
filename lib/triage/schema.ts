import { z } from "zod"

export const CATEGORIES = [
  "billing",
  "order",
  "technical",
  "account",
  "how_to",
  "other",
] as const

export const URGENCIES = ["low", "medium", "high"] as const

// The shape every classified message must match. The model is constrained to
// it, and the AI SDK validates the reply against it before we use it.
export const TicketClassification = z.object({
  category: z
    .enum(CATEGORIES)
    .describe("The one category that best fits the most urgent issue"),
  urgency: z
    .enum(URGENCIES)
    .describe("How soon a person needs to act, using the urgency rules"),
  summary: z
    .string()
    .min(1)
    .describe(
      "One plain English sentence, under 25 words, a support agent can act on"
    ),
})

export type TicketClassification = z.infer<typeof TicketClassification>
