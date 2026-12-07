import { APICallError, LoadAPIKeyError, NoObjectGeneratedError } from "ai"
import { z } from "zod"

import { MODEL_IDS } from "@/lib/ai/models"
import { classifyMessage } from "@/lib/triage/classify"

const RequestBody = z.object({
  message: z.string().trim().min(1).max(10_000),
  model: z.enum(MODEL_IDS).optional(),
})

// POST /api/classify  { message, model? }
// Returns { classification: { category, urgency, summary }, ...metrics }
export async function POST(request: Request) {
  const body = RequestBody.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return Response.json(
      { error: "Invalid request", issues: body.error.issues },
      { status: 400 }
    )
  }

  try {
    return Response.json(
      await classifyMessage(body.data.message, body.data.model)
    )
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      // The model replied, but not with valid JSON for the schema.
      return Response.json(
        { error: "Model output did not match the schema", text: error.text },
        { status: 502 }
      )
    }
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
    return Response.json({ error: "Classification failed" }, { status: 500 })
  }
}
