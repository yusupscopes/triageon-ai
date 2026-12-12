"use client"

import { CheckIcon, TicketIcon, XIcon } from "lucide-react"

import {
  Confirmation,
  ConfirmationAccepted,
  ConfirmationAction,
  ConfirmationActions,
  ConfirmationRejected,
  ConfirmationRequest,
  ConfirmationTitle,
} from "@/components/ai-elements/confirmation"
import { Shimmer } from "@/components/ai-elements/shimmer"
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool"
import { Badge } from "@/components/ui/badge"
import type { ChatMessage } from "@/lib/chat/tools"

type Part = ChatMessage["parts"][number]
type LookupOrderPart = Extract<Part, { type: "tool-lookupOrder" }>
type CreateTicketPart = Extract<Part, { type: "tool-createTicket" }>

const STATUS_LABELS = {
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
} as const

// Shows what the assistant is doing while it looks up an order, then a
// collapsible record of the call and its result.
export function LookupOrderPart({ part }: { part: LookupOrderPart }) {
  const orderId = part.input?.orderId

  if (part.state === "input-streaming" || part.state === "input-available") {
    return (
      <Shimmer className="text-sm">
        {orderId
          ? `Looking up order #${orderId}...`
          : "Looking up the order..."}
      </Shimmer>
    )
  }

  let title = `Looked up order #${orderId}`
  if (part.state === "output-available") {
    title = part.output.found
      ? `Order #${part.output.order.orderId}: ${STATUS_LABELS[part.output.order.status]}`
      : `No order #${part.output.orderId} found`
  } else if (part.state === "output-error") {
    title = `Couldn't look up order #${orderId}`
  }

  return (
    <Tool>
      <ToolHeader type={part.type} state={part.state} title={title} />
      <ToolContent>
        <ToolInput input={part.input} />
        <ToolOutput
          output={part.state === "output-available" ? part.output : undefined}
          errorText={part.state === "output-error" ? part.errorText : undefined}
        />
      </ToolContent>
    </Tool>
  )
}

// Asks the customer to confirm a ticket before it is created, then shows the
// outcome.
export function CreateTicketPart({
  part,
  onRespond,
}: {
  part: CreateTicketPart
  onRespond: (approvalId: string, approved: boolean) => void
}) {
  if (part.state === "input-streaming" || part.state === "input-available") {
    return <Shimmer className="text-sm">Preparing a support ticket...</Shimmer>
  }

  if (part.state === "output-error") {
    return (
      <p className="text-sm text-destructive">
        The ticket couldn&apos;t be created. Please try again.
      </p>
    )
  }

  const { summary, urgency, orderId } = part.input

  return (
    <Confirmation approval={part.approval} state={part.state}>
      <ConfirmationTitle className="flex flex-col gap-2">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <TicketIcon className="size-4" />
          {part.state === "approval-requested"
            ? "Open a support ticket?"
            : "Support ticket"}
          <Badge variant={urgency === "high" ? "destructive" : "secondary"}>
            {urgency} urgency
          </Badge>
          {orderId && <Badge variant="outline">Order #{orderId}</Badge>}
        </span>
        <span className="text-muted-foreground">{summary}</span>
      </ConfirmationTitle>

      <ConfirmationRequest>
        <span className="text-xs text-muted-foreground">
          A support agent will follow up on this ticket.
        </span>
      </ConfirmationRequest>

      <ConfirmationAccepted>
        <span className="flex items-center gap-1.5 text-sm">
          <CheckIcon className="size-4 text-green-600" />
          {part.state === "output-available"
            ? `Ticket ${part.output.ticketId} created.`
            : "Creating the ticket..."}
        </span>
      </ConfirmationAccepted>

      <ConfirmationRejected>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <XIcon className="size-4" />
          Ticket not created.
        </span>
      </ConfirmationRejected>

      {part.approval && (
        <ConfirmationActions>
          <ConfirmationAction
            variant="outline"
            onClick={() => onRespond(part.approval!.id, false)}
          >
            Cancel
          </ConfirmationAction>
          <ConfirmationAction
            onClick={() => onRespond(part.approval!.id, true)}
          >
            Create ticket
          </ConfirmationAction>
        </ConfirmationActions>
      )}
    </Confirmation>
  )
}
