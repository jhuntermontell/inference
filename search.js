import OpenAI from "openai";

const client = new OpenAI()

// helper - cosine similarity between two vectors
function cosineSimilarity(a, b) {
    const dot = a.reduce((sum, val, i) => sum + val * b[i], 0)
    const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0))
    const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0))
    return dot / (magA * magB)
}

// catalogue - where a db would be in real app
const pieces = [
  'Gymnopédie No.1 by Satie — slow, melancholic, simple and calming',
  'Clair de Lune by Debussy — gentle, reflective, impressionist moonlight',
  'Fantasie Impromptu by Chopin — fast, dramatic, technically demanding',
  'Ballade No.1 by Chopin — intense, stormy, virtuosic and passionate',
  'Für Elise by Beethoven — gentle and simple, great for beginners',
  'Flight of the Bumblebee — extremely fast, frenetic, show-off piece',
]

// embed all catalogue entries
const catalogueResponse = await client.embeddings.create({
  model: 'text-embedding-3-small',
  input: pieces
})
const catalogueVectors = catalogueResponse.data.map(d => d.embedding)

// embed the search query
const query = 'something peaceful for background music while studying'
const queryResponse = await client.embeddings.create({
  model: 'text-embedding-3-small',
  input: query
})
const queryVector = queryResponse.data[0].embedding

// score every piece against the query
const results = pieces
  .map((piece, i) => ({
    piece,
    score: cosineSimilarity(queryVector, catalogueVectors[i])
  }))
  .sort((a, b) => b.score - a.score)

console.log(`\nQuery: "${query}"\n`)
results.forEach((r, i) => {
  console.log(`${i + 1}. ${r.score.toFixed(3)} — ${r.piece}`)
})