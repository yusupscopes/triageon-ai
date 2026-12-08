import { openai } from "@ai-sdk/openai"
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  TypeValidationError,
  validateUIMessages,
  type UIMessage,
} from "ai"
import { z } from "zod"

import { DEFAULT_MODEL } from "@/lib/ai/models"
import { CHAT_INSTRUCTIONS, CHAT_PROMPT_VERSION } from "@/lib/chat/prompt"
import { CHAT_ID_PATTERN, loadChat, saveChat } from "@/lib/chat/store"
import { trimToBudget } from "@/lib/chat/trim"

// Allow streaming responses up to 30 seconds.
export const maxDuration = 30

const MAX_MESSAGE_CHARS = 4_000

// The client sends only its latest user message; the server owns the
// history, so a client cannot rewrite what the assistant said earlier.
// "submit-message" sends a new question; "regenerate-message" resends the
// question whose answer should be replaced.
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

  const message = await parseUserMessage(body.data.message)
  if (!message) {
    return Response.json(
      {
        error: `Send one user message with text under ${MAX_MESSAGE_CHARS} characters.`,
      },
      { status: 400 }
    )
  }

  // Keep the stored history up to this question and put the question last.
  // For a new question nothing is cut. For a regenerate, the old answer is
  // cut, and a question that never reached the server (say the network
  // dropped) is still answered rather than the one before it.
  const stored = loadChat(chatId)
  const index = stored.findIndex((m) => m.id === message.id)
  const history = [...(index === -1 ? stored : stored.slice(0, index)), message]

  // Save the question before calling the model, so it survives a failed or
  // stopped reply and "Retry" has something to answer.
  saveChat(chatId, history)

  const trimmed = trimToBudget(history)
  const start = performance.now()
  let firstTokenMs: number | null = null

  const result = streamText({
    model: openai(DEFAULT_MODEL),
    instructions: CHAT_INSTRUCTIONS,
    messages: await convertToModelMessages(trimmed.messages),
    // Stop paying for tokens as soon as the user presses Stop.
    abortSignal: request.signal,
    onChunk: ({ chunk }) => {
      if (firstTokenMs === null && chunk.type === "text-delta") {
        firstTokenMs = Math.round(performance.now() - start)
      }
    },
    onEnd: ({ totalUsage, finishReason }) => {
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

// Accepts only a user message made of text parts, within the length limit.
async function parseUserMessage(input: unknown): Promise<UIMessage | null> {
  try {
    const [message] = await validateUIMessages({ messages: [input] })
    if (message.role !== "user") return null
    if (!message.parts.every((part) => part.type === "text")) return null
    const length = message.parts.reduce(
      (sum, part) => sum + (part.type === "text" ? part.text.length : 0),
      0
    )
    if (length === 0 || length > MAX_MESSAGE_CHARS) return null
    return message
  } catch (error) {
    if (TypeValidationError.isInstance(error)) return null
    throw error
  }
}
