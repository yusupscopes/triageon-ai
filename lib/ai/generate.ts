import { openai } from "@ai-sdk/openai"
import { generateText } from "ai"

import { DEFAULT_MODEL, type ModelId, type ReasoningLevel } from "./models"

type RunPromptOptions = {
  prompt: string
  model?: ModelId
  temperature?: number
  reasoning?: ReasoningLevel
}

// Calls the model once and logs tokens and latency for every call,
// whether it succeeds or fails.
export async function runPrompt({
  prompt,
  model = DEFAULT_MODEL,
  temperature,
  reasoning,
}: RunPromptOptions) {
  const start = performance.now()

  try {
    const result = await generateText({
      model: openai(model),
      prompt,
      temperature,
      reasoning,
    })

    const latencyMs = Math.round(performance.now() - start)
    const log = {
      event: "llm_call",
      model,
      temperature: temperature ?? null,
      reasoning: reasoning ?? null,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      latencyMs,
      finishReason: result.finishReason,
      // e.g. "temperature is not supported" when the model is reasoning.
      warnings: result.warnings,
    }
    console.log(JSON.stringify(log))

    return { text: result.text, ...log }
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "llm_call_error",
        model,
        temperature: temperature ?? null,
        reasoning: reasoning ?? null,
        latencyMs: Math.round(performance.now() - start),
        error: error instanceof Error ? error.message : String(error),
      })
    )
    throw error
  }
}
