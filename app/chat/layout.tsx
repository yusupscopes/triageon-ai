import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { connection } from "next/server"

import { buttonVariants } from "@/components/ui/button"
import { listChats } from "@/lib/chat/store"

export default async function ChatLayout({ children }: LayoutProps<"/chat">) {
  await connection()
  const chats = listChats()

  return (
    <div className="flex h-svh">
      <aside className="hidden w-64 shrink-0 flex-col gap-2 border-r p-3 md:flex">
        <Link
          href="/chat"
          prefetch={false}
          className={buttonVariants({
            variant: "outline",
            className: "w-full",
          })}
        >
          <PlusIcon />
          New chat
        </Link>
        <nav className="flex min-h-0 flex-col gap-0.5 overflow-y-auto text-sm">
          {chats.map((chat) => (
            <Link
              key={chat.id}
              href={`/chat/${chat.id}`}
              className="truncate rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {chat.title}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  )
}
