import { openai } from "@ai-sdk/openai"
import { generateText, Output } from "ai"

import { DEFAULT_MODEL, type ModelId } from "@/lib/ai/models"

import {
  CLASSIFIER_INSTRUCTIONS,
  formatCustomerMessage,
  PROMPT_VERSION,
} from "./prompt"
import { TicketClassification } from "./schema"

// Classifies one customer message into { category, urgency, summary }.
// Throws NoObjectGeneratedError if the reply does not match the schema.
export async function classifyMessage(
  message: string,
  model: ModelId = DEFAULT_MODEL
) {
  const start = performance.now()

  try {
    const result = await generateText({
      model: openai(model),
      instructions: CLASSIFIER_INSTRUCTIONS,
      prompt: formatCustomerMessage(message),
      output: Output.object({
        name: "TicketClassification",
        description: "Triage result for one customer support message",
        schema: TicketClassification,
      }),
    })

    const log = {
      event: "classify",
      model,
      promptVersion: PROMPT_VERSION,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      latencyMs: Math.round(performance.now() - start),
    }
    console.log(JSON.stringify(log))

    return { classification: result.output, ...log }
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "classify_error",
        model,
        promptVersion: PROMPT_VERSION,
        latencyMs: Math.round(performance.now() - start),
        error: error instanceof Error ? error.message : String(error),
      })
    )
    throw error
  }
}
