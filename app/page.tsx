import { FoodRagChat } from "@/components/food-rag-chat";
import { Utensils } from "lucide-react";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Utensils className="h-4 w-4 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-semibold text-foreground">Food RAG</h1>
          </div>
          <p className="hidden text-sm text-muted-foreground sm:block">
            AI-powered food knowledge assistant
          </p>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex flex-1 flex-col">
        <FoodRagChat />
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-3">
        <p className="text-center text-xs text-muted-foreground">
          Powered by Upstash Vector + Groq LLaMA 3.1
        </p>
      </footer>
    </div>
  );
}
