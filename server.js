import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import Anthropic from '@anthropic-ai/sdk'

const app = express()
app.use(cors())
app.use(express.json())

const client = new Anthropic()

app.post('/chat', async (req, res) => {
    const { messages } = req.body

    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')

    const stream = client.messages.stream({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        system: 'You are a helpful assistant. Be concise.',
        messages
    })

    stream.on('text', (text) => {
        res.write(`data: ${JSON.stringify({ text})}\n\n`)
    })

    stream.on('finalMessage', () => {
        res.write('data: [DONE]\n\n')
        res.end()
    })

    stream.on('error', (err) => {
        res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`)
        res.end()
    })
})

app.listen(3001, () => console.log('Server running on http://localhost:3001'))