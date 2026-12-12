// Session 4: send each prompt in scripts/tool-cases.json to /api/chat and
// check which tools the model called. Some prompts must call a tool, others
// must not.
//
// Needs the dev server running (`npm run dev`) and OPENAI_API_KEY in .env.local.
// Each case runs in a new chat whose ID starts with "tooltest-".
// Usage: npm run test:tools [-- http://localhost:3000]

import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"

const baseUrl = process.argv[2] ?? "http://localhost:3000"
const cases = JSON.parse(
  await readFile(new URL("./tool-cases.json", import.meta.url), "utf8")
)

// Reads the UI message stream and returns the tools called and the reply.
// A createTicket call stops at its approval request, which still counts as
// a call: the model chose the tool, and the customer decides the rest.
async function runCase(message) {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: `tooltest-${randomUUID().slice(0, 8)}`,
      trigger: "submit-message",
      message: {
        id: randomUUID(),
        role: "user",
        parts: [{ type: "text", text: message }],
      },
    }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`)

  const tools = []
  let text = ""
  for (const line of (await res.text()).split("\n")) {
    if (!line.startsWith("data: ") || line === "data: [DONE]") continue
    const chunk = JSON.parse(line.slice(6))
    if (chunk.type === "tool-input-start") tools.push(chunk.toolName)
    if (chunk.type === "text-delta") text += chunk.delta
    if (chunk.type === "error") throw new Error(chunk.errorText)
  }
  return { tools, text }
}

const rows = []
for (const testCase of cases) {
  try {
    const { tools, text } = await runCase(testCase.message)
    const problems = [
      ...testCase.mustCall
        .filter((name) => !tools.includes(name))
        .map((name) => `did not call ${name}`),
      ...testCase.mustNotCall
        .filter((name) => tools.includes(name))
        .map((name) => `called ${name}`),
    ]
    rows.push({
      id: testCase.id,
      pass: problems.length ? "FAIL" : "ok",
      tools: tools.join(", ") || "(none)",
      problem: problems.join("; "),
    })
    console.log(`\n${testCase.id}: ${text.replace(/\s+/g, " ").slice(0, 160)}`)
  } catch (error) {
    rows.push({ id: testCase.id, pass: "FAIL", problem: error.message })
  }
}

const failed = rows.filter((row) => row.pass === "FAIL").length
console.log()
console.table(rows)
console.log(`${cases.length - failed}/${cases.length} passed`)
process.exitCode = failed ? 1 : 0
