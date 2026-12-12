import { notFound } from "next/navigation"
import { connection } from "next/server"

import { Chat } from "@/components/chat/chat"
import { CHAT_ID_PATTERN, loadChat } from "@/lib/chat/store"
import type { ChatMessage } from "@/lib/chat/tools"

export default async function ChatPage(props: PageProps<"/chat/[id]">) {
  const { id } = await props.params
  if (!CHAT_ID_PATTERN.test(id)) notFound()

  // The database driver is synchronous: read it at request time, not at build.
  await connection()
  const messages = loadChat(id) as ChatMessage[]

  // `key` gives each chat its own useChat state when switching chats.
  return <Chat key={id} id={id} initialMessages={messages} />
}
