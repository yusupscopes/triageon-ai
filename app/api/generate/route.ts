import { APICallError, LoadAPIKeyError } from "ai"
import { z } from "zod"

import { runPrompt } from "@/lib/ai/generate"
import { MODEL_IDS, REASONING_LEVELS } from "@/lib/ai/models"

const RequestBody = z.object({
  prompt: z.string().trim().min(1).max(10_000),
  model: z.enum(MODEL_IDS).optional(),
  temperature: z.number().min(0).max(1).optional(),
  reasoning: z.enum(REASONING_LEVELS).optional(),
})

// POST /api/generate  { prompt, model?, temperature?, reasoning? }
export async function POST(request: Request) {
  const body = RequestBody.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return Response.json(
      { error: "Invalid request", issues: body.error.issues },
      { status: 400 }
    )
  }

  try {
    return Response.json(await runPrompt(body.data))
  } catch (error) {
    if (LoadAPIKeyError.isInstance(error)) {
      return Response.json(
        { error: "OPENAI_API_KEY is not set. Add it to .env.local." },
        { status: 500 }
      )
    }
    if (APICallError.isInstance(error)) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode ?? 502 }
      )
    }
    return Response.json({ error: "Model call failed" }, { status: 500 })
  }
}
