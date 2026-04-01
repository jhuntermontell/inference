import 'dotenv/config'
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

// Haiku pricing as of 2025 (per million tokens)
const PRICING = {
  'claude-haiku-4-5-20251001': { input: 0.80, output: 4.00 },
  'claude-sonnet-4-5': { input: 3.00, output: 15.00 },
}

function calculateCost(model, inputTokens, outputTokens) {
  const prices = PRICING[model]
  if (!prices) return null
  const inputCost = (inputTokens / 1_000_000) * prices.input
  const outputCost = (outputTokens / 1_000_000) * prices.output
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
    formatted: `$${(inputCost + outputCost).toFixed(6)}`
  }
}

async function trackedCall(model, systemPrompt, userMessage) {
  const response = await client.messages.create({
    model,
    max_tokens: 512,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }]
  })

  const { input_tokens, output_tokens } = response.usage
  const cost = calculateCost(model, input_tokens, output_tokens)

  console.log(`Model: ${model}`)
  console.log(`Tokens: ${input_tokens} in / ${output_tokens} out`)
  console.log(`Cost: ${cost.formatted}`)
  console.log(`Response: ${response.content[0].text.slice(0, 80)}...`)
  console.log('─'.repeat(50))

  return response
}

// Compare models on same task
const SYSTEM = 'You are a piano teacher. Answer in 2-3 sentences max.'
const USER = 'What is the best way to practice scales?'

console.log('Cost comparison across models:\n')
await trackedCall('claude-haiku-4-5-20251001', SYSTEM, USER)
await trackedCall('claude-sonnet-4-5', SYSTEM, USER)