import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'

const client = new Anthropic()

// ── Pricing table ─────────────────────────────────────────────
const PRICING = {
  'claude-haiku-4-5-20251001': { input: 0.80, output: 4.00 },
  'claude-sonnet-4-5':          { input: 3.00, output: 15.00 },
}

// ── Log file ──────────────────────────────────────────────────
const LOG_FILE = 'ai-traces.jsonl'

function appendLog(entry) {
  fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + '\n')
}

// ── Cost calculator ───────────────────────────────────────────
function calcCost(model, inputTokens, outputTokens) {
  const p = PRICING[model]
  if (!p) return null
  return ((inputTokens / 1e6) * p.input) + ((outputTokens / 1e6) * p.output)
}

// ── Traced API call ───────────────────────────────────────────
export async function tracedCall({ name, model, system, messages, maxTokens = 1024 }) {
  const startTime = Date.now()
  const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  let response
  let error = null

  try {
    response = await client.messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages
    })
  } catch (err) {
    error = err.message
    throw err
  } finally {
    const duration = Date.now() - startTime
    const inputTokens = response?.usage?.input_tokens ?? 0
    const outputTokens = response?.usage?.output_tokens ?? 0
    const cost = calcCost(model, inputTokens, outputTokens)

    const entry = {
      traceId,
      name,
      model,
      timestamp: new Date().toISOString(),
      duration_ms: duration,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      cost_usd: cost,
      stop_reason: response?.stop_reason ?? null,
      input: messages[messages.length - 1]?.content ?? null,
      output: response?.content[0]?.text ?? null,
      error
    }

    appendLog(entry)
    console.log(`[trace] ${name} — ${duration}ms — $${cost?.toFixed(6) ?? 'unknown'} — ${inputTokens}in/${outputTokens}out`)
  }

  return response
}

// ── Span timer (for non-LLM steps) ───────────────────────────
export function span(name) {
  const start = Date.now()
  return {
    end: (meta = {}) => {
      const duration = Date.now() - start
      appendLog({ name, type: 'span', duration_ms: duration, timestamp: new Date().toISOString(), ...meta })
      console.log(`[span]  ${name} — ${duration}ms`)
    }
  }
}

// ── Log reader / summary ──────────────────────────────────────
export function summariseLogs() {
  if (!fs.existsSync(LOG_FILE)) {
    console.log('No traces yet.')
    return
  }

  const lines = fs.readFileSync(LOG_FILE, 'utf-8').trim().split('\n')
  const entries = lines.map(l => JSON.parse(l))

  const llmCalls = entries.filter(e => e.traceId)
  const totalCost = llmCalls.reduce((sum, e) => sum + (e.cost_usd ?? 0), 0)
  const totalTokens = llmCalls.reduce((sum, e) => sum + e.input_tokens + e.output_tokens, 0)
  const avgDuration = llmCalls.reduce((sum, e) => sum + e.duration_ms, 0) / llmCalls.length

  console.log('\n── Trace summary ─────────────────────────────')
  console.log(`Total LLM calls:  ${llmCalls.length}`)
  console.log(`Total tokens:     ${totalTokens.toLocaleString()}`)
  console.log(`Total cost:       $${totalCost.toFixed(6)}`)
  console.log(`Avg latency:      ${Math.round(avgDuration)}ms`)
  console.log('\nBreakdown by operation:')

  const byName = {}
  llmCalls.forEach(e => {
    if (!byName[e.name]) byName[e.name] = { calls: 0, cost: 0, tokens: 0 }
    byName[e.name].calls++
    byName[e.name].cost += e.cost_usd ?? 0
    byName[e.name].tokens += e.input_tokens + e.output_tokens
  })

  Object.entries(byName).forEach(([name, stats]) => {
    console.log(`  ${name}: ${stats.calls} calls, ${stats.tokens} tokens, $${stats.cost.toFixed(6)}`)
  })
  console.log('──────────────────────────────────────────────\n')
}