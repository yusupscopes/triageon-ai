"use client"

import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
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

type ChatProps = {
  id: string
  initialMessages: UIMessage[]
}

export function Chat({ id, initialMessages }: ChatProps) {
  const router = useRouter()
  const [input, setInput] = useState("")

  const { messages, sendMessage, regenerate, stop, status, error } = useChat({
    id,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // The server keeps the history, so send only the latest user message:
      // the new question, or on regenerate the one to answer again.
      prepareSendMessagesRequest: ({ id, messages, trigger }) => ({
        body: { id, trigger, message: messages.at(-1) },
      }),
    }),
    // Refresh the server-rendered chat list so a new chat shows up there.
    onFinish: () => router.refresh(),
  })

  const isBusy = status === "submitted" || status === "streaming"
  const last = messages.at(-1)

  function handleSubmit({ text }: PromptInputMessage) {
    if (!text.trim() || isBusy) return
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
                  {message.parts.map((part, i) =>
                    part.type === "text" ? (
                      <MessageResponse
                        key={`${message.id}-${i}`}
                        isAnimating={
                          status === "streaming" && message.id === last?.id
                        }
                      >
                        {part.text}
                      </MessageResponse>
                    ) : null
                  )}
                </MessageContent>
                {message.role === "assistant" &&
                  message.id === last?.id &&
                  !isBusy && (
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
                <Button size="sm" variant="outline" onClick={() => regenerate()}>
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
              placeholder="Type your question..."
              maxLength={4000}
            />
          </PromptInputBody>
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit
              status={status}
              onStop={stop}
              disabled={!isBusy && !input.trim()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  )
}
