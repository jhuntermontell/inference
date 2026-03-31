import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import fs from 'fs'

const anthropic = new Anthropic()
const openai = new OpenAI()

// ── RAG index (from lesson 2.2) ───────────────────────────────
function chunkText(text, chunkSize = 200, overlap = 40) {
  const words = text.split(/\s+/)
  const chunks = []
  let i = 0
  while (i < words.length) {
    chunks.push(words.slice(i, i + chunkSize).join(' '))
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
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: chunks
  })
  return chunks.map((chunk, i) => ({
    text: chunk,
    vector: response.data[i].embedding
  }))
}

async function retrieve(query, index, topK = 2) {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: query
  })
  const queryVector = response.data[0].embedding
  return index
    .map(entry => ({ text: entry.text, score: cosineSimilarity(queryVector, entry.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(c => c.text)
}

// ── Piece database (from lesson 2.3) ─────────────────────────
const pieceDatabase = {
  'clair de lune': { composer: 'Debussy', grade: 7, period: 'Impressionist', techniques: ['pedalling', 'voicing', 'rubato'], avgWeeksToLearn: 20 },
  'fur elise': { composer: 'Beethoven', grade: 4, period: 'Classical', techniques: ['arpeggios', 'legato', 'hand independence'], avgWeeksToLearn: 8 },
  'gymnopedie no 1': { composer: 'Satie', grade: 5, period: 'Impressionist', techniques: ['voicing', 'pedalling', 'slow control'], avgWeeksToLearn: 12 },
  'moonlight sonata mvt 1': { composer: 'Beethoven', grade: 6, period: 'Classical', techniques: ['triplet ostinato', 'voicing', 'pedal control'], avgWeeksToLearn: 16 },
  'prelude in c major': { composer: 'Bach', grade: 3, period: 'Baroque', techniques: ['arpeggios', 'finger independence', 'evenness'], avgWeeksToLearn: 6 },
}

// ── Tool definitions ──────────────────────────────────────────
const tools = [
  {
    name: 'find_repertoire',
    description: 'Find suitable piano pieces for a student based on their grade level and available time. Always use this before recommending pieces.',
    input_schema: {
      type: 'object',
      properties: {
        grade: { type: 'number', description: 'Student grade level 1-8' },
        max_weeks: { type: 'number', description: 'Maximum weeks available to learn' }
      },
      required: ['grade']
    }
  },
  {
    name: 'get_teaching_guidance',
    description: 'Retrieve relevant teaching advice from the piano teaching guide. Use this to ground lesson plans in established pedagogy.',
    input_schema: {
      type: 'object',
      properties: {
        topic: { type: 'string', description: 'The teaching topic to look up, e.g. "practice techniques" or "beginner instruction"' }
      },
      required: ['topic']
    }
  },
  {
    name: 'save_lesson_plan',
    description: 'Save the completed lesson plan to disk. Use this as the final step once the plan is fully formed.',
    input_schema: {
      type: 'object',
      properties: {
        student_name: { type: 'string' },
        plan: { type: 'string', description: 'The complete lesson plan in markdown format' }
      },
      required: ['student_name', 'plan']
    }
  }
]

// ── Tool execution ────────────────────────────────────────────
async function executeTool(name, input, ragIndex) {
  if (name === 'find_repertoire') {
    const matches = Object.entries(pieceDatabase)
      .filter(([_, p]) => p.grade <= (input.grade + 1) && p.grade >= (input.grade - 1))
      .filter(([_, p]) => !input.max_weeks || p.avgWeeksToLearn <= input.max_weeks)
      .map(([title, p]) => ({ title, ...p }))
    return matches.length > 0 ? { matches } : { error: 'No pieces found' }
  }

  if (name === 'get_teaching_guidance') {
    const chunks = await retrieve(input.topic, ragIndex)
    return { guidance: chunks.join('\n\n') }
  }

  if (name === 'save_lesson_plan') {
    const filename = `lesson-plan-${input.student_name.toLowerCase().replace(/\s+/g, '-')}.md`
    fs.writeFileSync(filename, input.plan)
    console.log(`\n📄 Saved: ${filename}`)
    return { success: true, filename }
  }
}

// ── Agent loop ────────────────────────────────────────────────
async function runAgent(studentProfile) {
  console.log('\n' + '═'.repeat(60))
  console.log(`Agent starting for: ${studentProfile.name}`)
  console.log('═'.repeat(60))

  const ragIndex = await buildIndex('document.txt')

  const messages = [{
    role: 'user',
    content: `Create a detailed lesson plan for this student:
    
Name: ${studentProfile.name}
Current grade: ${studentProfile.grade}
Weeks until exam: ${studentProfile.weeksUntilExam}
Known weaknesses: ${studentProfile.weaknesses}
Goal: ${studentProfile.goal}

Steps to follow:
1. Find suitable repertoire using find_repertoire
2. Get relevant teaching guidance using get_teaching_guidance  
3. Create a comprehensive lesson plan
4. Save it using save_lesson_plan`
  }]

const MAX_TURNS = 20
  let turns = 0

  while (turns < MAX_TURNS) {
    turns++

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 4096,
      tools,
      tool_choice: { type: 'auto' },
      system: `You are an expert piano teaching assistant. You MUST follow these steps in order:
1. Call find_repertoire to get suitable pieces
2. Call get_teaching_guidance at least once
3. Call save_lesson_plan with the COMPLETE finished plan — do not describe what you will do, just do it
You are not finished until save_lesson_plan has been called successfully.`,
      messages
    })

    console.log(`Turn ${turns} — stop_reason: ${response.stop_reason}`)

    if (response.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: response.content })

      const toolResults = []
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue

        console.log(`\n→ ${block.name}(${JSON.stringify(block.input)})`)
        const result = await executeTool(block.name, block.input, ragIndex)
        console.log(`← ${JSON.stringify(result).slice(0, 120)}...`)

        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify(result)
        })
      }

      messages.push({ role: 'user', content: toolResults })
      continue
    }

    // final response
    const text = response.content.find(b => b.type === 'text')?.text
    console.log('\n' + '─'.repeat(60))
    console.log('Agent complete.')
    console.log('─'.repeat(60))
    console.log(text)
    break
  }
  if (turns >= MAX_TURNS) {
    console.error('Agent hit turn limit — check for loops')
  }
}

// ── Run it ────────────────────────────────────────────────────
await runAgent({
  name: 'Sarah Chen',
  grade: 4,
  weeksUntilExam: 10,
  weaknesses: 'rushing through difficult passages, weak left hand',
  goal: 'Pass grade 5 exam with distinction'
})