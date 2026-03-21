"use server";

import Groq from "groq-sdk";

const GROQ_MODEL = "llama-3.1-8b-instant";

interface VectorResult {
  id: string;
  score: number;
  metadata?: {
    original_text?: string;
    region?: string;
    type?: string;
  };
}

interface UpstashQueryResponse {
  result: VectorResult[];
}

export interface RAGSource {
  text: string;
  region: string;
  type: string;
  score: number;
}

export interface RAGResponse {
  sources: RAGSource[];
  answer: string;
  error?: string;
  tokenUsage?: {
    prompt: number;
    completion: number;
  };
}

async function queryUpstashVector(
  question: string,
  topK: number = 3
): Promise<RAGSource[]> {
  const url = process.env.UPSTASH_VECTOR_REST_URL;
  const token = process.env.UPSTASH_VECTOR_REST_READONLY_TOKEN;

  if (!url || !token) {
    throw new Error("Missing Upstash Vector credentials");
  }

  const response = await fetch(`${url}/query-data`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: question,
      topK,
      includeMetadata: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Upstash query failed: ${response.status} - ${errorText}`);
  }

  const data: UpstashQueryResponse = await response.json();

  return (data.result || []).map((r) => ({
    text: r.metadata?.original_text || "",
    region: r.metadata?.region || "Unknown",
    type: r.metadata?.type || "Unknown",
    score: r.score,
  }));
}

async function generateGroqResponse(
  question: string,
  context: string
): Promise<{ answer: string; tokenUsage?: { prompt: number; completion: number } }> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("Missing GROQ_API_KEY");
  }

  const groq = new Groq({ apiKey });

  const messages: Groq.Chat.Completions.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content:
        "You are a helpful assistant that answers questions about food using the provided context. Be concise and accurate. If the context does not contain enough information, say so.",
    },
    {
      role: "user",
      content: `Use the following context to answer the question.\n\nContext:\n${context}\n\nQuestion: ${question}`,
    },
  ];

  const completion = await groq.chat.completions.create({
    model: GROQ_MODEL,
    messages,
    temperature: 0.7,
    max_completion_tokens: 512,
    top_p: 0.95,
  });

  return {
    answer: completion.choices[0]?.message?.content?.trim() || "No response generated.",
    tokenUsage: completion.usage
      ? {
          prompt: completion.usage.prompt_tokens,
          completion: completion.usage.completion_tokens,
        }
      : undefined,
  };
}

export async function ragQuery(question: string): Promise<RAGResponse> {
  try {
    // Step 1: Vector search
    const sources = await queryUpstashVector(question, 3);

    if (sources.length === 0) {
      return {
        sources: [],
        answer: "I couldn't find relevant information for that question.",
      };
    }

    // Step 2: Build context from sources
    const context = sources.map((s) => s.text).join("\n");

    // Step 3: Generate answer with Groq
    const { answer, tokenUsage } = await generateGroqResponse(question, context);

    return {
      sources,
      answer,
      tokenUsage,
    };
  } catch (error) {
    console.error("RAG query error:", error);
    return {
      sources: [],
      answer: "",
      error: error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}
