# v0-food-rag-app

An AI-powered food knowledge assistant built with [Next.js](https://nextjs.org), [Upstash Vector](https://upstash.com/docs/vector/overall/getstarted), and [Groq](https://console.groq.com). Ask questions about fruits, vegetables, spices, and more — the app retrieves the most relevant data from a vector database and uses an LLM to produce an accurate, grounded answer.

## Architecture

This app follows a **Retrieval-Augmented Generation (RAG)** pattern. Instead of relying solely on the LLM's training data, every question first retrieves semantically relevant food entries from a vector database and then passes them as grounding context to the language model. This keeps answers accurate, up-to-date, and constrained to the data you actually upserted.

### Request flow

```
Browser (Next.js Client Component)
     │  user submits a question
     ▼
Next.js Server Action  ─── app/actions.ts ───────────────────────────────┐
     │                                                                     │
     │  Step 1 – Vector search                                             │
     ├──► POST /query-data  →  Upstash Vector REST API                    │
     │        body: { data: question, topK: 3, includeMetadata: true }    │
     │        ◄── returns top-3 entries with score, original_text,        │
     │             region, type                                            │
     │                                                                     │
     │  Step 2 – Build context string                                      │
     │        joins the original_text fields of all retrieved entries      │
     │                                                                     │
     │  Step 3 – LLM generation                                            │
     ├──► Groq Chat Completions  →  llama-3.1-8b-instant                  │
     │        system: "answer using context; say if not enough info"       │
     │        user:   context + question                                   │
     │        temperature: 0.7  |  max_tokens: 512  |  top_p: 0.95        │
     │        ◄── returns answer text + prompt/completion token counts     │
     │                                                                     │
     └──► RAGResponse { sources[], answer, tokenUsage } back to browser ──┘
     │
     ▼
Chat UI renders:
  • Retrieved Sources card  – numbered source cards with score badges
  • AI Response card        – grounded answer + token usage footer
```

### Components

| Component | File | Responsibility |
|---|---|---|
| Chat UI | `components/food-rag-chat.tsx` | Client-side state, message list, input form, source & answer cards |
| Server Action | `app/actions.ts` | Runs the full RAG pipeline server-side; calls Upstash and Groq |
| Root layout | `app/layout.tsx` | Theme provider, global styles |
| Page | `app/page.tsx` | Renders `FoodRagChat` inside the full-height shell |

### Technology stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | Next.js 16, React 19, Tailwind CSS | `"use client"` component with `useTransition` for non-blocking UX |
| Server logic | Next.js Server Actions (`"use server"`) | Keeps API keys server-side; no separate API route needed |
| Vector store | [Upstash Vector](https://upstash.com/docs/vector/overall/getstarted) | Managed serverless vector DB; `/query-data` endpoint auto-embeds the query |
| LLM inference | [Groq](https://console.groq.com) – `llama-3.1-8b-instant` | Low-latency inference via the Groq SDK; returns token usage for observability |
| Deployment | [Vercel](https://vercel.com) | Serverless/Edge functions; env vars set in the Vercel dashboard |

### Key design decisions

- **Server Actions instead of API routes** – the Groq and Upstash credentials never leave the server; the client only receives the serialised `RAGResponse` object.
- **Upstash `/query-data` endpoint** – accepts raw text and handles embedding internally, so no embedding model needs to run in the app itself.
- **`topK: 3`** – three retrieved entries strike a balance between context richness and prompt length; adjust in `app/actions.ts` → `queryUpstashVector` to suit your dataset.
- **Temperature 0.7** – allows natural-sounding answers while still being grounded by the retrieved context passed in the prompt.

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
