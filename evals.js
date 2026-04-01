import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// ── Test cases ────────────────────────────────────────────────
const TEST_CASES = [
  {
    name: 'JSON output — valid structure',
    input: 'Clair de Lune by Debussy',
    validate: (output) => {
      const json = JSON.parse(output)
      if (!json.title) throw new Error('Missing title')
      if (!json.difficulty) throw new Error('Missing difficulty')
      if (!['beginner','intermediate','advanced'].includes(json.difficulty)) {
        throw new Error(`Invalid difficulty: ${json.difficulty}`)
      }
      if (typeof json.estimated_weeks_to_learn !== 'number') {
        throw new Error('estimated_weeks_to_learn must be a number')
      }
      if (!Array.isArray(json.key_techniques)) {
        throw new Error('key_techniques must be an array')
      }
      return true
    }
  },
  {
    name: 'JSON output — no markdown fences',
    input: 'Fur Elise by Beethoven',
    validate: (output) => {
      if (output.includes('```')) throw new Error('Output contains markdown fences')
      return true
    }
  },
  {
    name: 'JSON output — correct piece identified',
    input: 'Moonlight Sonata by Beethoven',
    validate: (output) => {
      const json = JSON.parse(output)
      if (!json.composer.toLowerCase().includes('beethoven')) {
        throw new Error(`Wrong composer: ${json.composer}`)
      }
      return true
    }
  }
]

// ── The prompt being tested ───────────────────────────────────
const SYSTEM_PROMPT = `Analyse a piano piece and return ONLY valid JSON. No markdown. No code fences. No backticks. Raw JSON only, starting with {.
{"title":"Für Elise","composer":"Beethoven","difficulty":"intermediate","estimated_weeks_to_learn":8,"key_techniques":["arpeggios","legato melody"]}
{"title":"Moonlight Sonata Mvt 1","composer":"Beethoven","difficulty":"advanced","estimated_weeks_to_learn":20,"key_techniques":["triplet ostinato","voicing","pedal control"]}
Now analyse:`

// ── Run evals ─────────────────────────────────────────────────
async function runEval(testCase) {
  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: testCase.input }]
  })

  const raw = response.content[0].text
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

  try {
    const passed = testCase.validate(cleaned)
    return { name: testCase.name, status: 'PASS', tokens: response.usage.input_tokens + response.usage.output_tokens }
  } catch (err) {
    return { name: testCase.name, status: 'FAIL', reason: err.message, output: cleaned.slice(0, 100) }
  }
}

async function runAllEvals() {
  console.log('Running evals...\n')
  const results = []

  for (const testCase of TEST_CASES) {
    const result = await runEval(testCase)
    results.push(result)
    const icon = result.status === 'PASS' ? '✅' : '❌'
    console.log(`${icon} ${result.name}`)
    if (result.status === 'FAIL') {
      console.log(`   Reason: ${result.reason}`)
      console.log(`   Output: ${result.output}`)
    } else {
      console.log(`   Tokens used: ${result.tokens}`)
    }
  }

  const passed = results.filter(r => r.status === 'PASS').length
  console.log(`\n${passed}/${results.length} passed`)
}

await runAllEvals()