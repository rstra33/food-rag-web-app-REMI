# v0-food-rag-app

An AI-powered food knowledge assistant built with [Next.js](https://nextjs.org), [Upstash Vector](https://upstash.com/docs/vector/overall/getstarted), and [Groq](https://console.groq.com). Ask questions about fruits, vegetables, spices, and more — the app retrieves the most relevant data from a vector database and uses an LLM to produce an accurate, grounded answer.

## Architecture

```
Browser Chat UI (Client Component)
  │  submit question
  ▼
Server Action: ragQuery(question)
  │  orchestrates retrieval + generation
  ├──► Upstash Vector /query-data
  │      returns top-K matches + metadata
  └──► Groq chat.completions
      consumes merged context from retrieved sources
  ▼
Structured RAGResponse
  │  answer + sources + optional token usage + optional error
  ▼
Chat UI renders answer and source cards
```

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS |
| App entry | `app/page.tsx` |
| Chat client | `components/food-rag-chat.tsx` |
| Server orchestration | `app/actions.ts` (`ragQuery`) |
| Vector store | [Upstash Vector](https://upstash.com/docs/vector/overall/getstarted) |
| LLM inference | [Groq](https://console.groq.com) – `llama-3.1-8b-instant` |
| Deployment | [Vercel](https://vercel.com) |

### Runtime Flow (Per Question)

1. The user types a question in the chat input in `FoodRagChat` (client component).
2. The client calls the server action `ragQuery(question)` from `app/actions.ts`.
3. `ragQuery` performs vector retrieval via `queryUpstashVector`:
   - Sends `POST {UPSTASH_VECTOR_REST_URL}/query-data`
   - Uses bearer auth with `UPSTASH_VECTOR_REST_READONLY_TOKEN`
   - Sends `{ data: question, topK: 3, includeMetadata: true }`
4. Upstash returns semantically similar entries. The app normalizes each result into:
   - `text` from `metadata.original_text`
   - `region` from `metadata.region`
   - `type` from `metadata.type`
   - `score` from vector similarity
5. The server concatenates retrieved texts into a single context block.
6. The server calls Groq (`llama-3.1-8b-instant`) with:
   - A system prompt enforcing concise, context-grounded answers
   - A user message containing both context and question
7. The server returns a typed `RAGResponse` object to the client.
8. The client updates the pending message and renders:
   - Retrieved source cards (including region, type, similarity score)
   - Final answer
   - Token usage when provided by Groq

### Data Contracts

- `RAGSource`
  - `text: string`
  - `region: string`
  - `type: string`
  - `score: number`
- `RAGResponse`
  - `sources: RAGSource[]`
  - `answer: string`
  - `error?: string`
  - `tokenUsage?: { prompt: number; completion: number }`

### Error and Empty-Result Behavior

- Missing env vars (`UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_READONLY_TOKEN`, `GROQ_API_KEY`) throw explicit server-side errors.
- Upstash non-2xx responses include status and body text in the thrown error.
- If retrieval returns no matches, the app returns a safe fallback answer instead of calling Groq.
- Any uncaught exception is converted into a structured `RAGResponse.error` so the UI can display a user-visible error card.

### Why This Architecture Works

- Keeps API keys server-only by isolating external service calls in a server action.
- Uses retrieval before generation to ground outputs in indexed food knowledge.
- Returns both answer and evidence (sources) to improve transparency.
- Preserves responsive UX via optimistic "loading" messages and transition-based updates in the client.

## Built with v0

This repository is linked to a [v0](https://v0.app) project. You can continue developing by visiting the link below — start new chats to make changes, and v0 will push commits directly to this repo. Every merge to `main` will automatically deploy.

[Continue working on v0 →](https://v0.app/chat/projects/prj_dZCvDPw3qPzU3iVaVCRm63boVtxI)

---

## Local Development

### Prerequisites

- **Node.js** 18 or later
- An **Upstash** account with a Vector database created ([get started](https://upstash.com/docs/vector/overall/getstarted))
- A **Groq** API key ([get one](https://console.groq.com/keys))

### 1. Clone and install

```bash
git clone https://github.com/rstra33/v0-food-rag-app.git
cd v0-food-rag-app
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the project root with the following keys:

```bash
# Upstash Vector
UPSTASH_VECTOR_REST_URL=https://<your-vector-endpoint>.upstash.io
UPSTASH_VECTOR_REST_READONLY_TOKEN=<your-readonly-token>

# Groq
GROQ_API_KEY=<your-groq-api-key>
```

You can find your Upstash Vector credentials in the [Upstash Console](https://console.upstash.com) under your Vector database → **REST API**.
Your Groq API key is available at [console.groq.com/keys](https://console.groq.com/keys).

### 3. Populate the Upstash Vector database

The application queries an existing Upstash Vector index. Before running the app you need to upsert food data into the index. Each vector entry should carry the following metadata fields:

| Field | Type | Description |
|---|---|---|
| `original_text` | string | The human-readable food description shown in the UI |
| `region` | string | Geographic region (e.g. `"South Asia"`, `"Mediterranean"`) |
| `type` | string | Category (e.g. `"Fruit"`, `"Spice"`, `"Vegetable"`) |

**Example using the Upstash Vector REST API:**

```bash
curl "$UPSTASH_VECTOR_REST_URL/upsert-data" \
  -H "Authorization: Bearer $UPSTASH_VECTOR_WRITE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {
      "id": "mango-1",
      "data": "Mango is a sweet tropical fruit with yellow-orange flesh, native to South Asia.",
      "metadata": {
        "original_text": "Mango is a sweet tropical fruit with yellow-orange flesh, native to South Asia.",
        "region": "South Asia",
        "type": "Fruit"
      }
    }
  ]'
```

Upstash Vector automatically embeds the `data` field and stores the result. Repeat this for every food item you want the assistant to know about.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The page auto-updates as you edit files.

---

## Migrating from Local to Cloud

This section explains how to take a working local setup and deploy it to production on Vercel while keeping the same cloud services (Upstash Vector and Groq).

### Why the migration is straightforward

Both **Upstash Vector** and **Groq** are fully managed cloud services — there is no local component to migrate. The only step is making the same environment variables available in your production environment.

### Step 1 — Push your code to GitHub

If you created the project locally, push it to a GitHub repository:

```bash
git remote add origin https://github.com/<your-username>/v0-food-rag-app.git
git push -u origin main
```

### Step 2 — Import the project on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and click **Add New Project**.
2. Select your GitHub repository.
3. Vercel detects the Next.js framework automatically — click **Deploy** (you will add env vars in the next step before the build succeeds).

### Step 3 — Add environment variables in Vercel

In your Vercel project, go to **Settings → Environment Variables** and add the same three variables you used locally:

| Variable | Where to find it |
|---|---|
| `UPSTASH_VECTOR_REST_URL` | Upstash Console → your Vector DB → REST API |
| `UPSTASH_VECTOR_REST_READONLY_TOKEN` | Upstash Console → your Vector DB → REST API |
| `GROQ_API_KEY` | [console.groq.com/keys](https://console.groq.com/keys) |

Set each variable for the **Production**, **Preview**, and **Development** environments as needed.

### Step 4 — Redeploy

After saving the environment variables, trigger a new deployment:

- Go to **Deployments** in your Vercel project and click **Redeploy** on the latest build, **or**
- Push a new commit to `main` — Vercel will pick it up automatically.

### Step 5 — Verify

Once the deployment is live, open your Vercel deployment URL and ask a question about food. You should see retrieved sources from Upstash Vector and an answer generated by Groq, identical to local behaviour.

> **Note:** The Upstash Vector database is shared between your local and production environments. Any food data you upserted during local development is immediately available in production — no data migration required.

---

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Upstash Vector Documentation](https://upstash.com/docs/vector/overall/getstarted)
- [Groq API Documentation](https://console.groq.com/docs/openai)
- [v0 Documentation](https://v0.app/docs)

<a href="https://v0.app/chat/api/kiro/clone/rstra33/v0-food-rag-app" alt="Open in Kiro"><img src="https://pdgvvgmkdvyeydso.public.blob.vercel-storage.com/open%20in%20kiro.svg?sanitize=true" /></a>
