import OpenAI from 'openai'

const client = new OpenAI()
// reads OPENAI_API_KEY from environment

const response = await client.embeddings.create({
  model: 'text-embedding-3-small',  // 1536 dimensions, fast, cheap
  input: 'something relaxing for bedtime'
})

const vector = response.data[0].embedding
console.log(`Vector length: ${vector.length}`)
console.log(`First 5 values: ${vector.slice(0, 5).map(n => n.toFixed(4))}`)