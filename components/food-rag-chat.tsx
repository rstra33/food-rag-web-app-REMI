"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { ragQuery, type RAGResponse, type RAGSource } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Send, Sparkles, Search, BookOpen, AlertCircle } from "lucide-react";

interface Message {
  id: string;
  question: string;
  response?: RAGResponse;
  isLoading?: boolean;
}

function SourceCard({ source, index }: { source: RAGSource; index: number }) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-secondary/50 p-3">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
        {index + 1}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm leading-relaxed text-foreground">{source.text}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <span className="inline-flex items-center rounded-full bg-accent/30 px-2 py-0.5 text-xs font-medium text-accent-foreground">
            {source.region}
          </span>
          <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
            {source.type}
          </span>
          <span className="text-xs text-muted-foreground">
            Score: {(source.score * 100).toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  return (
    <div className="space-y-4">
      {/* User Question */}
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-primary-foreground">
          <p className="text-sm leading-relaxed">{message.question}</p>
        </div>
      </div>

      {/* AI Response */}
      {message.isLoading ? (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent">
            <Sparkles className="h-4 w-4 text-accent-foreground" />
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Spinner className="h-4 w-4" />
            <span className="text-sm">Searching and generating response...</span>
          </div>
        </div>
      ) : message.response ? (
        <div className="space-y-4">
          {/* Error State */}
          {message.response.error ? (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="flex items-start gap-3 p-4">
                <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
                <div>
                  <p className="font-medium text-destructive">Error</p>
                  <p className="mt-1 text-sm text-destructive/80">
                    {message.response.error}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Sources */}
              {message.response.sources.length > 0 && (
                <Card className="border-border/50 bg-card/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <Search className="h-4 w-4" />
                      Retrieved Sources ({message.response.sources.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {message.response.sources.map((source, idx) => (
                      <SourceCard key={idx} source={source} index={idx} />
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* AI Answer */}
              <Card className="border-primary/20 bg-gradient-to-br from-card to-secondary/20">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-primary">
                    <BookOpen className="h-4 w-4" />
                    AI Response
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-foreground">
                    {message.response.answer}
                  </p>
                  {message.response.tokenUsage && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Tokens: {message.response.tokenUsage.prompt} in /{" "}
                      {message.response.tokenUsage.completion} out
                    </p>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function FoodRagChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || isPending) return;

    const messageId = Date.now().toString();

    // Add loading message
    setMessages((prev) => [
      ...prev,
      { id: messageId, question, isLoading: true },
    ]);
    setInput("");

    startTransition(async () => {
      const response = await ragQuery(question);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, response, isLoading: false } : m
        )
      );
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">
              Ask about food!
            </h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              I can answer questions about fruits, vegetables, spices, and more
              using AI-powered semantic search.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {[
                "What yellow fruits do you know?",
                "Tell me about spicy foods",
                "What fruits are sweet?",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => {
                    setInput(suggestion);
                    inputRef.current?.focus();
                  }}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-secondary"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-6">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="border-t border-border bg-card/80 p-4 backdrop-blur-sm">
        <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about food..."
            disabled={isPending}
            className="flex-1"
          />
          <Button type="submit" disabled={isPending || !input.trim()}>
            {isPending ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="sr-only">Send</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
