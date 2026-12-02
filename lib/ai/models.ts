// Models this app can call, keyed by OpenAI model ID.
export const MODELS = {
  // Small tier: fast and cheap ($0.10 / $0.50 per 1M input / output tokens).
  // Honors `temperature` only when reasoning is "none".
  "gpt-6-luna": { tier: "small" },
  // Frontier tier: most capable, slower and pricier ($8 / $40 per 1M tokens).
  // Always reasons, so it ignores `temperature`.
  "gpt-6.2-astra": { tier: "frontier" },
} as const

export type ModelId = keyof typeof MODELS

export const MODEL_IDS = Object.keys(MODELS) as [ModelId, ...ModelId[]]

export const DEFAULT_MODEL: ModelId = "gpt-6-luna"

// How much the model reasons before answering. "none" turns reasoning off.
export const REASONING_LEVELS = ["none", "low", "medium", "high"] as const

export type ReasoningLevel = (typeof REASONING_LEVELS)[number]
