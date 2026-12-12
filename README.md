# Triageon AI

A support chatbot for a product's customers. It answers questions from the product's help docs and links the pages it used, looks up orders, opens support tickets (after asking first), and passes the chat to a real person when it isn't sure.

> **Status: early work in progress.** Right now this repo is a Next.js app with its UI components installed. The chatbot features below are planned and will be added step by step.

## Why

Most questions a support team gets are already answered in the help docs, or only need a quick order lookup. Each one still waits in a queue for a person. This assistant handles those common questions right away, so the support team can spend their time on the hard ones.

## What it will do

- **Answer from the docs:** replies use the product's own help pages and link the pages they came from. If the docs don't cover a question, it says it doesn't know instead of guessing.
- **Sort each message:** every message gets a category, an urgency level and a short summary.
- **Look up orders:** it checks an order's status when the customer gives an order number.
- **Open support tickets:** it drafts a ticket and asks the customer to confirm before creating it.
- **Hand off to a person:** when it isn't confident, or the customer asks for a human, it passes the chat to a support agent.
- **Learn from feedback:** customers can rate answers with thumbs up or down, and those ratings feed the test set used to measure answer quality.

## What it won't do

- Give refunds or change accounts without a person approving it.
- Work over email or voice. The first version is chat only.

## Goals

- First words of a reply appear in under 1.5 seconds.
- At least 90% of answers pass the test set, and no answer cites a page that doesn't support it.
- Each conversation costs less than $0.01 in AI usage.

## Built with

- [Next.js](https://nextjs.org) and TypeScript
- [shadcn/ui](https://ui.shadcn.com) (Base UI) and [AI Elements](https://ai-sdk.dev/elements) for the interface
- [AI SDK](https://ai-sdk.dev) to talk to the AI model (Anthropic or OpenAI)

## Run it locally

You need [Node.js](https://nodejs.org) installed.

```bash
npm install
npm run dev
```

Then open http://localhost:3000/chat. Replies stream in as they are written, and you can stop a reply or retry it.

Conversations are saved in a local SQLite file at `.data/triageon.sqlite` (Node's built-in driver, so there is nothing to install), and they come back when you reload. Each turn sends the model only the newest messages that fit in about 4,000 tokens (`HISTORY_TOKEN_BUDGET` in `lib/chat/trim.ts`). Run `npm run test:chat` to test the trimming and the tool approval rules.

The assistant can call two tools:

- `lookupOrder(orderId)` reads an order from a mock order list (`lib/support/orders.ts`). Try orders 4411, 7710, 8023, 9150 and 5532.
- `createTicket(summary, urgency)` opens a support ticket. The customer has to press **Create ticket** before it runs.

With the dev server running, `npm run test:tools` sends 6 prompts and checks that the model calls a tool only when it should.
