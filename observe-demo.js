import { tracedCall, span, summariseLogs } from './observe.js'

// Simulate a RAG pipeline with tracing at each step

// Step 1 — embedding (non-LLM, use a span)
const embedSpan = span('embed-query')
await new Promise(r => setTimeout(r, 45)) // simulate embedding call
embedSpan.end({ chunks: 4, query: 'when to introduce pedal' })

// Step 2 — retrieval (non-LLM)
const retrieveSpan = span('retrieve-chunks')
await new Promise(r => setTimeout(r, 12))
retrieveSpan.end({ top_score: 0.553, chunks_returned: 3 })

// Step 3 — LLM generation (traced call)
await tracedCall({
  name: 'rag-answer',
  model: 'claude-haiku-4-5-20251001',
  system: 'You are a piano teaching assistant. Answer concisely.',
  messages: [{ role: 'user', content: 'When should I introduce the sustain pedal?' }],
  maxTokens: 256
})

// Step 4 — a second call with a different operation name
await tracedCall({
  name: 'piece-analysis',
  model: 'claude-haiku-4-5-20251001',
  system: 'Analyse piano pieces. Return 1 sentence.',
  messages: [{ role: 'user', content: 'Describe Clair de Lune in one sentence.' }],
  maxTokens: 128
})

// Print the summary
summariseLogs()