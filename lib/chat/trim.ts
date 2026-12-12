import type { UIMessage } from "ai"

// How many tokens of chat history we send to the model each turn. The model's
// context window is far larger; this cap keeps cost and latency per turn flat
// as a conversation grows. The newest messages win.
export const HISTORY_TOKEN_BUDGET = 4_000

// Rough count: about 4 characters per token for English text, plus a few
// tokens of per-message overhead for the role and formatting. Good enough to
// enforce a budget; use the provider's tokenizer when you need exact numbers.
export function estimateTokens(message: UIMessage) {
  let chars = 0
  for (const part of message.parts) {
    if (part.type === "text" || part.type === "reasoning") {
      chars += part.text.length
    } else if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
      // Tool calls and results go to the model too, as JSON.
      const { input, output } = part as { input?: unknown; output?: unknown }
      chars += JSON.stringify(input ?? null).length
      chars += JSON.stringify(output ?? null).length
    }
  }
  return Math.ceil(chars / 4) + 4
}

export type TrimResult = {
  messages: UIMessage[]
  droppedCount: number
  estimatedTokens: number
}

// Keeps the newest messages whose estimated tokens fit in `budget`, dropping
// the oldest first. The latest message is always kept, even when it alone is
// over budget, so the model always sees what the user just asked. The kept
// history never starts with an assistant reply that lost its question.
export function trimToBudget(
  messages: UIMessage[],
  budget = HISTORY_TOKEN_BUDGET
): TrimResult {
  let start = messages.length
  let total = 0

  for (let i = messages.length - 1; i >= 0; i--) {
    const tokens = estimateTokens(messages[i])
    if (start < messages.length && total + tokens > budget) break
    total += tokens
    start = i
  }

  while (start < messages.length - 1 && messages[start].role === "assistant") {
    total -= estimateTokens(messages[start])
    start++
  }

  return {
    messages: messages.slice(start),
    droppedCount: start,
    estimatedTokens: total,
  }
}
