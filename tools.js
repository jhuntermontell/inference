import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// ── Your "database" ───────────────────────────────────────────
const pieceDatabase = {
  'clair de lune': {
    composer: 'Claude Debussy',
    grade: 7,
    period: 'Romantic/Impressionist',
    tempo: 'Andante sostenuto',
    techniques: ['pedalling', 'voicing', 'rubato'],
    avgWeeksToLearn: 20
  },
  'fur elise': {
    composer: 'Ludwig van Beethoven',
    grade: 4,
    period: 'Classical',
    tempo: 'Poco moto',
    techniques: ['arpeggios', 'legato', 'hand independence'],
    avgWeeksToLearn: 8
  },
  'gymnopedie no 1': {
    composer: 'Erik Satie',
    grade: 5,
    period: 'Impressionist',
    tempo: 'Lent et douloureux',
    techniques: ['voicing', 'pedalling', 'slow control'],
    avgWeeksToLearn: 12
  }
}

// ── Tool definitions ──────────────────────────────────────────
const tools = [
  {
    name: 'get_piece_info',
    description: 'Look up detailed information about a piano piece including grade, tempo, techniques required, and estimated learning time. Use when the user asks about a specific piece.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Title of the piano piece' },
        composer: { type: 'string', description: 'Composer name if known' }
      },
      required: ['title']
    }
  },
  {
    name: 'find_pieces_by_grade',
    description: 'Find piano pieces suitable for a specific grade level. Use when the user asks for recommendations at a particular level.',
    input_schema: {
      type: 'object',
      properties: {
        grade: { type: 'number', description: 'Grade level between 1 and 8' },
        max_weeks: { type: 'number', description: 'Maximum weeks the student has to learn' }
      },
      required: ['grade']
    }
  }
]

// ── Tool execution (your code, not Claude's) ──────────────────
function executeTool(name, input) {
  if (name === 'get_piece_info') {
    const key = input.title.toLowerCase().replace(/[^a-z0-9 ]/g, '')
    const piece = pieceDatabase[key]
    if (!piece) return { error: `No information found for "${input.title}"` }
    return piece
  }

  if (name === 'find_pieces_by_grade') {
    const matches = Object.entries(pieceDatabase)
      .filter(([_, p]) => p.grade === input.grade)
      .filter(([_, p]) => !input.max_weeks || p.avgWeeksToLearn <= input.max_weeks)
      .map(([title, p]) => ({ title, ...p }))
    if (matches.length === 0) return { error: 'No pieces found matching criteria' }
    return { matches }
  }
}

// ── The agent loop ────────────────────────────────────────────
async function chat(userMessage) {
  console.log(`\nUser: ${userMessage}`)

  const messages = [{ role: 'user', content: userMessage }]

  while (true) {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      tools,
      messages
    })

    // Claude wants to use a tool
    if (response.stop_reason === 'tool_use') {
      const toolUseBlock = response.content.find(b => b.type === 'tool_use')
      console.log(`\n→ Claude calls: ${toolUseBlock.name}(${JSON.stringify(toolUseBlock.input)})`)

      const result = executeTool(toolUseBlock.name, toolUseBlock.input)
      console.log(`← Result: ${JSON.stringify(result)}`)

      // add Claude's response and the tool result to the conversation
      messages.push({ role: 'assistant', content: response.content })
      messages.push({
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: toolUseBlock.id,
          content: JSON.stringify(result)
        }]
      })

      // loop again — Claude will now read the result and respond
      continue
    }

    // Claude is done — extract and print the final text response
    const text = response.content.find(b => b.type === 'text')?.text
    console.log(`\nClaude: ${text}\n`)
    console.log('─'.repeat(60))
    break
  }
}

// ── Test it ───────────────────────────────────────────────────
await chat('What grade is Clair de Lune and how long will it take me to learn?')
await chat('I have 10 weeks to prepare for an exam at grade 4. What should I play?')
await chat('Tell me about Fur Elise — techniques, tempo, everything.')