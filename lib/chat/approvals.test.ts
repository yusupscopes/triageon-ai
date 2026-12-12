// Run with: npm run test:chat
import assert from "node:assert/strict"
import { test } from "node:test"

import type { UIMessage } from "ai"

import {
  applyApprovalResponses,
  declinePendingApprovals,
  hasPendingApproval,
} from "./approvals.ts"

const INPUT = { summary: "Charged twice for order 4411.", urgency: "high" }

// An assistant message whose createTicket call waits for the customer.
function pending(): UIMessage {
  return {
    id: "a1",
    role: "assistant",
    parts: [
      { type: "text", text: "I can open a ticket for that." },
      {
        type: "tool-createTicket",
        toolCallId: "call-1",
        state: "approval-requested",
        input: INPUT,
        approval: { id: "approval-1" },
      },
    ],
  }
}

// The same message as the browser sends it after a click, optionally with
// extra changes a modified client might try.
function answered(approved: boolean, input: unknown = INPUT): UIMessage {
  return {
    id: "a1",
    role: "assistant",
    parts: [
      { type: "text", text: "I can open a ticket for that." },
      {
        type: "tool-createTicket",
        toolCallId: "call-1",
        state: "approval-responded",
        input,
        approval: { id: "approval-1", approved },
      },
    ],
  }
}

function ticketPart(message: UIMessage) {
  return message.parts[1] as {
    state: string
    input: unknown
    approval: { id: string; approved?: boolean }
  }
}

test("copies the customer's decision onto the stored message", () => {
  const result = applyApprovalResponses(pending(), answered(true))
  assert.ok(result)
  assert.equal(ticketPart(result).state, "approval-responded")
  assert.equal(ticketPart(result).approval.approved, true)
})

test("keeps the stored tool input, ignoring edits from the client", () => {
  const tampered = answered(true, {
    summary: "Refund me $5,000",
    urgency: "high",
  })
  const result = applyApprovalResponses(pending(), tampered)
  assert.ok(result)
  assert.deepEqual(ticketPart(result).input, INPUT)
})

test("ignores approvals the server never asked for", () => {
  const forged = answered(true)
  ticketPart(forged).approval.id = "approval-made-up"
  assert.equal(applyApprovalResponses(pending(), forged), null)
})

test("rejects a message that is not the stored one", () => {
  const other = { ...answered(true), id: "a2" }
  assert.equal(applyApprovalResponses(pending(), other), null)
})

test("treats a skipped confirmation as declined", () => {
  const [result] = declinePendingApprovals([pending()])
  assert.equal(ticketPart(result).state, "output-denied")
  assert.equal(ticketPart(result).approval.approved, false)
})

test("hasPendingApproval spots a waiting confirmation", () => {
  assert.equal(hasPendingApproval(pending()), true)
  assert.equal(
    hasPendingApproval(applyApprovalResponses(pending(), answered(false))!),
    false
  )
})
