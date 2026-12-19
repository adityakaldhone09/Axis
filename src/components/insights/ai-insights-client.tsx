"use client";

import * as React from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const SUGGESTED_QUESTIONS = [
  "How consistent was I this month?",
  "Which habit am I neglecting?",
  "What tasks do I need to finish today?",
  "Which tasks are overdue?",
  "What was my best-performing month this year?",
  "How many hours or units did I log this month?",
];

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: "gemini" | "local";
}

export function AiInsightsClient() {
  const [question, setQuestion] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>([]);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuestion("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed to query insights");
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              json.error || "Unable to analyze your tracking data right now.",
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: json.answer,
          source: json.source,
        },
      ]);
    } catch {
      toast.error("Network error while querying insights");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">AI Insights</h1>
        <p className="text-sm text-muted-foreground">
          Ask questions about your actual tracking records, consistency trends,
          and habit performance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#4A75F5]" />
            Ask Axis
          </CardTitle>
          <CardDescription>
            Every response is grounded in your stored habit logs—no fabricated
            statistics.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <Button
                key={q}
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7"
                disabled={loading}
                onClick={() => ask(q)}
              >
                {q}
              </Button>
            ))}
          </div>

          <div className="min-h-[260px] max-h-[460px] overflow-y-auto rounded-md border border-border bg-muted/20 p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-xs text-muted-foreground text-center">
                Select a prompt above or ask any question about your habits,
                streaks, or monthly consistency.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={
                    m.role === "user"
                      ? "ml-auto max-w-[85%] rounded-lg bg-primary text-primary-foreground px-3.5 py-2.5 text-sm"
                      : "mr-auto max-w-[90%] rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm space-y-1.5"
                  }
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  {m.source && (
                    <Badge variant="outline" className="text-[10px]">
                      {m.source === "gemini" ? "Gemini" : "Data Engine"}
                    </Badge>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing your records...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="Ask about your consistency, neglected habits, or totals..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
            />
            <Button type="submit" disabled={loading || question.trim().length < 2}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
