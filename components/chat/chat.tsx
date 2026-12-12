"use client"

import { useChat } from "@ai-sdk/react"
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai"
import { CopyIcon, MessageSquareIcon, RefreshCcwIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation"
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message"
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input"
import { Shimmer } from "@/components/ai-elements/shimmer"
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { hasPendingApproval } from "@/lib/chat/approvals"
import type { ChatMessage } from "@/lib/chat/tools"

import { CreateTicketPart, LookupOrderPart } from "./tool-parts"

type ChatProps = {
  id: string
  initialMessages: ChatMessage[]
}

export function Chat({ id, initialMessages }: ChatProps) {
  const router = useRouter()
  const [input, setInput] = useState("")

  const {
    messages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    addToolApprovalResponse,
  } = useChat<ChatMessage>({
    id,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // The server keeps the history, so send only the latest message: a new
      // question, the question to answer again, or the assistant message
      // carrying the customer's Confirm or Cancel.
      prepareSendMessagesRequest: ({ id, messages, trigger }) => ({
        body: { id, trigger, message: messages.at(-1) },
      }),
    }),
    // After Confirm or Cancel, send the decision so the assistant continues.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    // Refresh the server-rendered chat list so a new chat shows up there.
    onFinish: () => router.refresh(),
  })

  const isBusy = status === "submitted" || status === "streaming"
  const last = messages.at(-1)
  // While a ticket waits for Confirm or Cancel, the input waits too.
  const awaitingConfirmation = hasPendingApproval(last)

  function handleSubmit({ text }: PromptInputMessage) {
    if (!text.trim() || isBusy || awaitingConfirmation) return
    sendMessage({ text })
    setInput("")
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="mx-auto w-full max-w-3xl">
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<MessageSquareIcon className="size-8" />}
              title="How can we help?"
              description="Ask about an order, a charge, your account, or how to use the app."
            />
          ) : (
            messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  {message.parts.map((part, i) => {
                    const key = `${message.id}-${i}`
                    switch (part.type) {
                      case "text":
                        return (
                          <MessageResponse
                            key={key}
                            isAnimating={
                              status === "streaming" && message.id === last?.id
                            }
                          >
                            {part.text}
                          </MessageResponse>
                        )
                      case "tool-lookupOrder":
                        return <LookupOrderPart key={key} part={part} />
                      case "tool-createTicket":
                        return (
                          <CreateTicketPart
                            key={key}
                            part={part}
                            onRespond={(id, approved) =>
                              addToolApprovalResponse({ id, approved })
                            }
                          />
                        )
                      default:
                        return null
                    }
                  })}
                </MessageContent>
                {message.role === "assistant" &&
                  message.id === last?.id &&
                  !isBusy &&
                  !awaitingConfirmation && (
                    <MessageActions>
                      <MessageAction
                        label="Retry"
                        tooltip="Regenerate this answer"
                        onClick={() => regenerate()}
                      >
                        <RefreshCcwIcon className="size-3" />
                      </MessageAction>
                      <MessageAction
                        label="Copy"
                        tooltip="Copy"
                        onClick={() =>
                          navigator.clipboard.writeText(
                            message.parts
                              .map((p) => (p.type === "text" ? p.text : ""))
                              .join("")
                          )
                        }
                      >
                        <CopyIcon className="size-3" />
                      </MessageAction>
                    </MessageActions>
                  )}
              </Message>
            ))
          )}

          {status === "submitted" && (
            <Shimmer className="text-sm">Thinking...</Shimmer>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertTitle>Something went wrong</AlertTitle>
              <AlertDescription>
                The assistant couldn&apos;t answer your last message. Press
                Retry to try again.
              </AlertDescription>
              <AlertAction>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => regenerate()}
                >
                  <RefreshCcwIcon />
                  Retry
                </Button>
              </AlertAction>
            </Alert>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="mx-auto w-full max-w-3xl p-4 pt-0">
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder={
                awaitingConfirmation
                  ? "Create or cancel the ticket above first."
                  : "Type your question..."
              }
              disabled={awaitingConfirmation}
              maxLength={4000}
            />
          </PromptInputBody>
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit
              status={status}
              onStop={stop}
              disabled={!isBusy && (!input.trim() || awaitingConfirmation)}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  )
}
