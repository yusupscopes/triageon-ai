import { isToolUIPart, type UIMessage } from "ai"

// Tool approvals with a server-owned history.
//
// When the customer clicks Confirm or Cancel, the browser sends back the
// assistant message that asked for approval. We never store that message as
// sent: a modified client could change the ticket text or approve a different
// call. Instead we take only the decision (approved or not, plus an optional
// reason) for each approval the server itself requested, and copy it onto
// the stored message.

const MAX_REASON_CHARS = 500

// Returns the stored assistant message with the client's decisions applied,
// or null when the client message does not answer any pending approval.
export function applyApprovalResponses(
  stored: UIMessage,
  fromClient: UIMessage
): UIMessage | null {
  if (stored.role !== "assistant" || stored.id !== fromClient.id) return null

  const decisions = new Map<string, { approved: boolean; reason?: string }>()
  for (const part of fromClient.parts) {
    if (!isToolUIPart(part) || part.state !== "approval-responded") continue
    if (typeof part.approval.approved !== "boolean") continue
    const reason =
      typeof part.approval.reason === "string"
        ? part.approval.reason.slice(0, MAX_REASON_CHARS)
        : undefined
    decisions.set(part.approval.id, {
      approved: part.approval.approved,
      reason,
    })
  }

  let applied = 0
  const parts = stored.parts.map((part) => {
    if (!isToolUIPart(part) || part.state !== "approval-requested") return part
    const decision = decisions.get(part.approval.id)
    if (!decision) return part
    applied++
    return {
      ...part,
      state: "approval-responded" as const,
      approval: { ...part.approval, ...decision },
    }
  })

  return applied > 0 ? { ...stored, parts } : null
}

// When the customer sends a new message instead of answering an approval,
// treat every pending approval in the history as declined, so the model sees
// a complete tool call and does not act on it.
export function declinePendingApprovals(messages: UIMessage[]): UIMessage[] {
  return messages.map((message) => {
    if (message.role !== "assistant") return message
    let changed = false
    const parts = message.parts.map((part) => {
      if (!isToolUIPart(part) || part.state !== "approval-requested") {
        return part
      }
      changed = true
      return {
        ...part,
        state: "output-denied" as const,
        approval: {
          ...part.approval,
          approved: false as const,
          reason: "The customer moved on without confirming.",
        },
      }
    })
    return changed ? { ...message, parts } : message
  })
}

export function hasPendingApproval(message: UIMessage | undefined) {
  return (
    message?.role === "assistant" &&
    message.parts.some(
      (part) =>
        isToolUIPart(part) &&
        part.state === "approval-requested" &&
        !part.approval.isAutomatic
    )
  )
}
