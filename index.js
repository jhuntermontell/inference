import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic()
// reads ANTHROPIC_API_KEY from the environment automatically

const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: `Analyse a piano piece and return ONLY valid JSON. No markdown. No code fences. No backticks. Raw JSON only, starting with {.
    {"title":"Für Elise","composer":"Beethoven","difficulty":"intermediate","estimated_weeks_to_learn":8,"key_techniques":["arpeggios","legato melody"]}
    {"title":"Moonlight Sonata Mvt 1","composer":"Beethoven","difficulty":"advanced","estimated_weeks_to_learn":20,"key_techniques":["triplet ostinato","voicing","pedal control"]}
    Now analyse:`,

    messages: [
    { role: 'user', content: 'Clair de Lune by Debussy' }
    ]
    
})

const raw = response.content[0].text
const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
const json = JSON.parse(cleaned)

console.log(`Difficulty: ${json.difficulty}`)
console.log(`Est. weeks: ${json.estimated_weeks_to_learn}`)
console.log(`Techniques: ${json.key_techniques.join(', ')}`)