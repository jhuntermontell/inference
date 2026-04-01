# inference

A portfolio of AI engineering projects built while learning LLM development from scratch. Each file demonstrates a distinct skill — from a first API call to a multi-tool agent that plans, retrieves, and writes to disk.

Built with the Anthropic and OpenAI APIs in Node.js.

---

## Setup

**Requirements:** Node 18+, an Anthropic API key, an OpenAI API key.
```bash
git clone https://github.com/jhuntermontell/inference.git
cd inference
npm install
```

Create a `.env` file in the root:
```
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-proj-...
```

---

## Projects

### 1. Streaming chat UI
**Files:** `server.js`, `index.html`

A full-stack chat interface that streams Claude's responses token by token. React frontend communicates with an Express backend over Server-Sent Events (SSE). The API key never touches the browser.
```bash
node server.js         # start the backend on port 3001
npx serve .            # serve the frontend
# open http://localhost:PORT/index.html
```

---

### 2. RAG document Q&A
**File:** `rag.js`

A retrieval-augmented generation pipeline that answers questions grounded in a specific document. Chunks and embeds `document.txt` using OpenAI's embedding model, retrieves the most relevant passages via cosine similarity, then passes them to Claude as context. Claude only answers from what's in the document.
```bash
node rag.js
```

**Sample output:**
```
Question: When should I introduce the sustain pedal?
Answer: The sustain pedal should be introduced only after students
have solid legato finger technique...
```

---

### 3. Full AI agent
**File:** `agent.js`

A multi-step agent that receives a student profile and autonomously creates a detailed lesson plan. Uses a tool loop to call `find_repertoire`, retrieve pedagogical guidance via RAG, then writes the finished plan to disk. Demonstrates planning, tool use, and persistent memory in a single system.
```bash
node agent.js
# outputs lesson-plan-sarah-chen.md
```

The agent decides how many tool calls to make, what arguments to pass, and when it has enough information to act. The turn limit prevents runaway loops.

---

## Additional files

| File | What it demonstrates |
|---|---|
| `index.js` | First Anthropic API call. JSON output with few-shot prompting and defensive markdown stripping. |
| `search.js` | Semantic search using OpenAI embeddings and cosine similarity. Ranks a catalogue by meaning, not keywords. |
| `embeddings.js` | Bare embedding API call. Shows the raw vector returned for a piece of text. |
| `tools.js` | Tool use and function calling. Claude queries a piece database and recommends repertoire based on grade and timeline. |
| `evals.js` | Eval suite for the JSON output prompt. Structural, heuristic, and output validation tests. |
| `cost-tracker.js` | Side-by-side cost comparison across models on identical tasks. |
| `document.txt` | Piano teaching guide used as the RAG knowledge base. |
| `lesson-plan-sarah-chen.md` | Sample agent output — a 10-week exam prep plan generated autonomously. |

---

## Concepts covered

- Token-based inference and context window management
- Prompt engineering — role, format constraints, few-shot, chain of thought, JSON output
- Streaming responses with Server-Sent Events
- Embeddings and vector search (cosine similarity)
- RAG — chunking, indexing, retrieval, grounded generation
- Tool use and function calling
- Agentic loops with planning, memory, and stopping conditions
- Production patterns — evals, cost control, latency, error handling

---

## Stack

- **Runtime:** Node.js 24
- **LLM:** Anthropic Claude (Haiku, Sonnet)
- **Embeddings:** OpenAI text-embedding-3-small
- **Frontend:** React 18 (no build step)
- **Server:** Express
- **Streaming:** Server-Sent Events
