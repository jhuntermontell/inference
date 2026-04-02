import 'dotenv/config'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'

const openai = new OpenAI()
const anthropic = new Anthropic()

// ── Phase 1: Indexing ──────────────────────────────────────────

function chunkText(text, chunkSize = 200, overlap = 40) {
  const words = text.split(/\s+/)
  const chunks = []
  let i = 0
  while (i < words.length) {
    const chunk = words.slice(i, i + chunkSize).join(' ')
    chunks.push(chunk)
    i += chunkSize - overlap
  }
  return chunks
}

function cosineSimilarity(a, b) {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0)
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0))
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0))
  return dot / (magA * magB)
}

async function buildIndex(filePath) {
  const text = fs.readFileSync(filePath, 'utf-8')
  const chunks = chunkText(text)

  console.log(`Indexing ${chunks.length} chunks...`)

  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: chunks
  })

  return chunks.map((chunk, i) => ({
    text: chunk,
    vector: response.data[i].embedding
  }))
}

// ── Phase 2: Querying ──────────────────────────────────────────

async function retrieve(query, index, topK = 3) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: query
  })
  const queryVector = response.data[0].embedding

  return index
    .map(entry => ({
      text: entry.text,
      score: cosineSimilarity(queryVector, entry.vector)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
}

async function answer(query, index) {
  const topChunks = await retrieve(query, index)

  const context = topChunks
    .map((c, i) => `[${i + 1}] ${c.text}`)
    .join('\n\n')

  const response = await tracedCall({    
    name: 'rag-answer',
    model: 'claude-haiku-4-5-20251001',    
    system: `You are a piano teaching assistant. Answer the question using ONLY 
  the context provided. If the answer is not in the context, say so. 
  Be concise and cite which section your answer comes from.`,
    messages: [{ role: 'user', content: `Context:\n${context}\n\nQuestion: ${query}` }],
    maxTokens: 512
  })

  console.log(`\nQuestion: ${query}`)
  console.log(`\nRetrieved chunks:`)
  topChunks.forEach((c, i) => {
    console.log(`  [${i + 1}] score=${c.score.toFixed(3)} — "${c.text.slice(0, 60)}..."`)
  })
  console.log(`\nAnswer:\n${response.content[0].text}`)
  console.log('\n' + '─'.repeat(60) + '\n')
}

// ── Run it ─────────────────────────────────────────────────────

const index = await buildIndex('document.txt')

await answer('When should I introduce the sustain pedal?', index)
await answer('How should students practise difficult passages?', index)
await answer('What is the correct bench height?', index)