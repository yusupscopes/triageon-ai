import { generateId } from "ai"
import { connection } from "next/server"
import { redirect } from "next/navigation"

// /chat starts a new conversation under a fresh ID. Nothing is stored until
// the first message is sent, so opening this page never creates empty chats.
export default async function NewChatPage() {
  // Make this run per request, so every visit gets its own ID.
  await connection()
  redirect(`/chat/${generateId()}`)
}
