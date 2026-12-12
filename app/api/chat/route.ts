import { openai } from "@ai-sdk/openai"
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  TypeValidationError,
  validateUIMessages,
  type UIMessage,
} from "ai"
import { z } from "zod"

import { DEFAULT_MODEL } from "@/lib/ai/models"
import {
  applyApprovalResponses,
  declinePendingApprovals,
} from "@/lib/chat/approvals"
import { CHAT_INSTRUCTIONS, CHAT_PROMPT_VERSION } from "@/lib/chat/prompt"
import { CHAT_ID_PATTERN, loadChat, saveChat } from "@/lib/chat/store"
import { createChatTools } from "@/lib/chat/tools"
import { trimToBudget } from "@/lib/chat/trim"

// Allow streaming responses up to 30 seconds.
export const maxDuration = 30

const MAX_MESSAGE_CHARS = 4_000

// The server owns the history, so a client cannot rewrite what the assistant
// said earlier. The client sends only its latest message, which is one of:
// - a new question ("submit-message"),
// - the question whose answer should be replaced ("regenerate-message"),
// - the assistant message carrying the customer's Confirm or Cancel for a
//   tool approval ("submit-message", sent automatically after the click).
const RequestBody = z.object({
  id: z.string().regex(CHAT_ID_PATTERN),
  trigger: z.enum(["submit-message", "regenerate-message"]),
  message: z.unknown(),
})

const generateMessageId = createIdGenerator({ prefix: "msg", size: 16 })

// POST /api/chat  { id, trigger, message? }  → a UI message stream
export async function POST(request: Request) {
  const body = RequestBody.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return Response.json(
      { error: "Invalid request", issues: body.error.issues },
      { status: 400 }
    )
  }
  const { id: chatId } = body.data

  const incoming = await parseMessage(body.data.message)
  if (!incoming) {
    return Response.json({ error: "Invalid message" }, { status: 400 })
  }

  const stored = loadChat(chatId)
  let history: UIMessage[]

  if (incoming.role === "assistant") {
    // Confirm or Cancel on a tool approval: copy only the decisions onto the
    // stored message, then continue that same assistant message.
    const last = stored.at(-1)
    const answered = last && applyApprovalResponses(last, incoming)
    if (!answered) {
      return Response.json(
        { error: "There is no pending confirmation to answer." },
        { status: 409 }
      )
    }
    history = [...stored.slice(0, -1), answered]
  } else {
    if (!isValidQuestion(incoming)) {
      return Response.json(
        {
          error: `Send one user message with text under ${MAX_MESSAGE_CHARS} characters.`,
        },
        { status: 400 }
      )
    }
    // Keep the stored history up to this question and put the question
    // last. For a new question nothing is cut. For a regenerate, the old
    // answer is cut, and a question that never reached the server (say the
    // network dropped) is still answered rather than the one before it.
    // A confirmation the customer skipped by typing instead counts as Cancel.
    const index = stored.findIndex((m) => m.id === incoming.id)
    const before = index === -1 ? stored : stored.slice(0, index)
    history = [...declinePendingApprovals(before), incoming]
  }

  // Save before calling the model, so the question (or the decision)
  // survives a failed or stopped reply and "Retry" has something to answer.
  saveChat(chatId, history)

  const tools = createChatTools({ chatId })
  const trimmed = trimToBudget(history)
  const start = performance.now()
  let firstTokenMs: number | null = null

  const result = streamText({
    model: openai(DEFAULT_MODEL),
    instructions: CHAT_INSTRUCTIONS,
    messages: await convertToModelMessages(trimmed.messages, { tools }),
    tools,
    // Ask the customer before opening a ticket. Looking up an order only
    // reads data, so it runs without asking.
    toolApproval: { createTicket: "user-approval" },
    // Let the model call a tool, read the result, and answer, within one
    // request. Five steps is plenty for a support reply and caps a runaway
    // loop.
    stopWhen: isStepCount(5),
    // Stop paying for tokens as soon as the user presses Stop.
    abortSignal: request.signal,
    onChunk: ({ chunk }) => {
      // The first thing the customer sees: words, or a tool starting.
      if (
        firstTokenMs === null &&
        (chunk.type === "text-delta" || chunk.type === "tool-input-start")
      ) {
        firstTokenMs = Math.round(performance.now() - start)
      }
    },
    onEnd: ({ totalUsage, finishReason, steps }) => {
      console.log(
        JSON.stringify({
          event: "chat_turn",
          chatId,
          model: DEFAULT_MODEL,
          promptVersion: CHAT_PROMPT_VERSION,
          historyMessages: history.length,
          sentMessages: trimmed.messages.length,
          droppedMessages: trimmed.droppedCount,
          estimatedHistoryTokens: trimmed.estimatedTokens,
          steps: steps.length,
          toolCalls: steps.flatMap((step) =>
            step.toolCalls.map((call) => call.toolName)
          ),
          inputTokens: totalUsage.inputTokens,
          outputTokens: totalUsage.outputTokens,
          firstTokenMs,
          totalMs: Math.round(performance.now() - start),
          finishReason,
        })
      )
    },
    // The user pressed Stop or closed the tab. onEnd does not run then.
    onAbort: () => {
      console.log(
        JSON.stringify({
          event: "chat_turn_aborted",
          chatId,
          model: DEFAULT_MODEL,
          firstTokenMs,
          totalMs: Math.round(performance.now() - start),
        })
      )
    },
    onError: ({ error }) => {
      console.error(
        JSON.stringify({
          event: "chat_turn_error",
          chatId,
          model: DEFAULT_MODEL,
          latencyMs: Math.round(performance.now() - start),
          error: error instanceof Error ? error.message : String(error),
        })
      )
    },
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: history,
      generateMessageId,
      // What the browser sees when the model call fails. Keep it generic:
      // the real error is in the server log above.
      onError: () =>
        "The assistant couldn't answer just now. Please try again.",
      // Runs when the reply finishes, fails, or is stopped. A stopped reply
      // is saved as far as it got.
      onEnd: ({ messages }) => {
        saveChat(chatId, messages)
      },
    }),
  })
}

// Checks the shape of the incoming message. What a user message may contain
// is checked separately; an assistant message is never trusted as sent (see
// lib/chat/approvals.ts).
async function parseMessage(input: unknown): Promise<UIMessage | null> {
  try {
    const [message] = await validateUIMessages({ messages: [input] })
    return message.role === "system" ? null : message
  } catch (error) {
    if (TypeValidationError.isInstance(error)) return null
    throw error
  }
}

// A question: text parts only, within the length limit.
function isValidQuestion(message: UIMessage) {
  if (!message.parts.every((part) => part.type === "text")) return false
  const length = message.parts.reduce(
    (sum, part) => sum + (part.type === "text" ? part.text.length : 0),
    0
  )
  return length > 0 && length <= MAX_MESSAGE_CHARS
}
