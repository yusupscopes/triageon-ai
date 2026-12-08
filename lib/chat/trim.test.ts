// Run with: npm run test:trim  (Node strips the TypeScript types itself)
import assert from "node:assert/strict"
import { test } from "node:test"

import type { UIMessage } from "ai"

import { estimateTokens, trimToBudget } from "./trim.ts"

// A message of `tokens` estimated tokens (4 are per-message overhead).
function msg(id: string, role: UIMessage["role"], tokens: number): UIMessage {
  return {
    id,
    role,
    parts: [{ type: "text", text: "x".repeat((tokens - 4) * 4) }],
  }
}

test("estimateTokens counts about 4 characters per token plus overhead", () => {
  assert.equal(estimateTokens(msg("a", "user", 10)), 10)
})

test("keeps everything when history fits the budget", () => {
  const history = [msg("1", "user", 10), msg("2", "assistant", 10)]
  const result = trimToBudget(history, 100)
  assert.deepEqual(
    result.messages.map((m) => m.id),
    ["1", "2"]
  )
  assert.equal(result.droppedCount, 0)
  assert.equal(result.estimatedTokens, 20)
})

test("drops the oldest messages first", () => {
  const history = [
    msg("1", "user", 50),
    msg("2", "assistant", 50),
    msg("3", "user", 50),
    msg("4", "assistant", 50),
    msg("5", "user", 50),
  ]
  const result = trimToBudget(history, 160)
  assert.deepEqual(
    result.messages.map((m) => m.id),
    ["3", "4", "5"]
  )
  assert.equal(result.droppedCount, 2)
  assert.equal(result.estimatedTokens, 150)
})

test("never starts the kept history with an orphaned assistant reply", () => {
  const history = [
    msg("1", "user", 50),
    msg("2", "assistant", 50),
    msg("3", "user", 50),
  ]
  // 100 tokens fits "2" and "3", but "2" answers a question that was cut.
  const result = trimToBudget(history, 100)
  assert.deepEqual(
    result.messages.map((m) => m.id),
    ["3"]
  )
  assert.equal(result.estimatedTokens, 50)
})

test("always keeps the latest message, even over budget", () => {
  const history = [msg("1", "user", 10), msg("2", "user", 500)]
  const result = trimToBudget(history, 100)
  assert.deepEqual(
    result.messages.map((m) => m.id),
    ["2"]
  )
})
