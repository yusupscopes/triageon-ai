// Session 2: run the 10 test messages through /api/classify and check that
// each returns valid JSON with the expected category and urgency.
//
// Needs the dev server running (`npm run dev`) and OPENAI_API_KEY in .env.local.
// Usage: npm run test:classifier [-- http://localhost:3000]

import { readFile } from "node:fs/promises"

const baseUrl = process.argv[2] ?? "http://localhost:3000"
const cases = JSON.parse(
  await readFile(new URL("./triage-cases.json", import.meta.url), "utf8")
)

const rows = []
let promptVersion

for (const testCase of cases) {
  const res = await fetch(`${baseUrl}/api/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: testCase.message }),
  })
  const data = await res.json()

  if (!res.ok) {
    rows.push({ id: testCase.id, pass: "FAIL", problem: data.error })
    if (data.text) console.log(`\n${testCase.id} raw output: ${data.text}`)
    continue
  }

  promptVersion = data.promptVersion
  const { category, urgency, summary } = data.classification
  const problems = []
  if (category !== testCase.expected.category) {
    problems.push(`category ${category}, expected ${testCase.expected.category}`)
  }
  if (urgency !== testCase.expected.urgency) {
    problems.push(`urgency ${urgency}, expected ${testCase.expected.urgency}`)
  }
  for (const word of testCase.summaryMentions ?? []) {
    if (!summary.toLowerCase().includes(word)) {
      problems.push(`summary missing "${word}"`)
    }
  }

  rows.push({
    id: testCase.id,
    pass: problems.length ? "FAIL" : "ok",
    category,
    urgency,
    latencyMs: data.latencyMs,
    problem: problems.join("; "),
  })
  console.log(`\n${testCase.id}: ${summary}`)
}

const failed = rows.filter((row) => row.pass === "FAIL").length
console.log(`\nPrompt ${promptVersion ?? "?"}`)
console.table(rows)
console.log(`${cases.length - failed}/${cases.length} passed`)
process.exitCode = failed ? 1 : 0
