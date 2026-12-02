// Session 1 experiment: send the same prompt with different temperatures and
// model tiers, then compare the replies, token counts and latency.
//
// Needs the dev server running (`npm run dev`) and OPENAI_API_KEY in .env.local.
// Usage: npm run compare [-- http://localhost:3000]

const baseUrl = process.argv[2] ?? "http://localhost:3000"
const RUNS_PER_CONFIG = 2

const PROMPT =
  "A customer writes: \"My order #4821 still hasn't arrived after 10 days.\" " +
  "Write a short, friendly reply from the support team in 2-3 sentences."

const CONFIGS = [
  // Model tiers: small vs frontier, provider defaults.
  { label: "small tier", model: "gpt-6-luna" },
  { label: "frontier tier", model: "gpt-6.2-astra" },
  // Temperature only works with reasoning off.
  { label: "temp 0", model: "gpt-6-luna", reasoning: "none", temperature: 0 },
  { label: "temp 1", model: "gpt-6-luna", reasoning: "none", temperature: 1 },
  // With reasoning on, the SDK drops temperature and returns a warning.
  { label: "temp 1, reasoning on", model: "gpt-6-luna", temperature: 1 },
]

const rows = []

for (const config of CONFIGS) {
  for (let run = 1; run <= RUNS_PER_CONFIG; run++) {
    const res = await fetch(`${baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: PROMPT, ...config, label: undefined }),
    })
    const data = await res.json()

    if (!res.ok) {
      console.error(`${config.label} (run ${run}) failed: ${data.error}`)
      process.exit(1)
    }

    rows.push({
      config: config.label,
      run,
      inputTokens: data.inputTokens,
      outputTokens: data.outputTokens,
      latencyMs: data.latencyMs,
      warnings: data.warnings.length,
    })
    console.log(`\n### ${config.label} (run ${run})\n${data.text}`)
    for (const warning of data.warnings) {
      console.log(`warning: ${JSON.stringify(warning)}`)
    }
  }
}

console.log("\nSummary")
console.table(rows)
