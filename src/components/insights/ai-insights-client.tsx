"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowUp,
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Gauge,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { AxisLogo } from "@/components/layout/axis-logo";
import { cn } from "@/lib/utils";

const SUGGESTED_PROMPTS = [
  {
    label: "How consistent was I this month?",
    icon: BarChart3,
    hint: "Monthly completion rate",
  },
  {
    label: "Which habit am I neglecting?",
    icon: AlertCircle,
    hint: "Spot weak consistency",
  },
  {
    label: "What tasks do I need to finish today?",
    icon: CalendarClock,
    hint: "Due today & urgent",
  },
  {
    label: "Which tasks are overdue?",
    icon: Clock,
    hint: "Past-deadline check",
  },
  {
    label: "What was my best-performing month this year?",
    icon: TrendingUp,
    hint: "Yearly high point",
  },
  {
    label: "How many hours or units did I log this month?",
    icon: Gauge,
    hint: "Measurable totals",
  },
] as const;

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "gemini" | "local";
}

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function FormattedAnswer({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (key: string) => {
    if (!listItems) return;
    if (listItems.ordered) {
      blocks.push(
        <ol key={key} className="space-y-1.5 pl-5 list-decimal marker:text-[#4A75F5] marker:font-medium">
          {listItems.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={key} className="space-y-1.5 pl-4 list-disc marker:text-[#4A75F5]">
          {listItems.items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`list-${idx}`);
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);

    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(`list-prev-${idx}`);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[1]);
    } else if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(`list-prev-${idx}`);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
    } else {
      flushList(`list-end-${idx}`);
      blocks.push(
        <p key={`p-${idx}`} className="leading-relaxed">
          {renderInline(line)}
        </p>
      );
    }
  });
  flushList("list-final");

  return <div className="space-y-2.5 text-sm text-foreground/90">{blocks}</div>;
}

export function AiInsightsClient() {
  const [question, setQuestion] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const endRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const msgSeqRef = React.useRef(0);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2 || loading) return;

    const userMsg: Message = {
      id: `u-${++msgSeqRef.current}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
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
            id: `a-${++msgSeqRef.current}`,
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
          id: `a-${++msgSeqRef.current}`,
          role: "assistant",
          content: json.answer,
          source: json.source,
        },
      ]);
    } catch {
      toast.error("Network error while querying insights");
    } finally {
      setLoading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast.error("Could not copy response");
    }
  };

  const handleReset = () => {
    setMessages([]);
    setQuestion("");
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Insights</h1>
          <p className="text-sm text-muted-foreground">
            Grounded Q&amp;A over your actual habits, logs, and task deadlines.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4A75F5]/25 bg-[#4A75F5]/10 px-3 py-1 text-xs font-medium text-[#2E55CC] dark:text-[#84A4FF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4A75F5]" />
            Gemini connected
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Main Conversation Surface */}
      <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden min-h-[calc(100svh-16.5rem)] sm:min-h-[calc(100vh-13.5rem)] max-h-[760px]">
        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-8 sm:py-14 max-w-2xl mx-auto text-center">
              <div className="animate-axis-msg mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#4A75F5]/20 bg-[#4A75F5]/10">
                <AxisLogo showWordmark={false} size={26} />
              </div>
              <h2 className="animate-axis-msg text-lg font-semibold tracking-tight">
                Ask Axis about your consistency
              </h2>
              <p className="animate-axis-msg mt-1.5 text-sm text-muted-foreground max-w-md">
                Every answer reads your real database records—streaks, logged
                hours, overdue tasks, and monthly comparisons.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                {SUGGESTED_PROMPTS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      disabled={loading}
                      onClick={() => ask(item.label)}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className="animate-axis-msg group flex items-start gap-3 rounded-lg border border-border bg-background/60 p-3.5 text-left transition-all hover:border-[#4A75F5]/45 hover:bg-[#4A75F5]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A75F5] cursor-pointer"
                    >
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#4A75F5]/10 text-[#4A75F5] transition-transform group-hover:scale-105">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium text-foreground leading-snug">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-muted-foreground mt-0.5">
                          {item.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div
                    key={m.id}
                    className="animate-axis-msg flex justify-end"
                  >
                    <div className="w-fit max-w-[78%] rounded-2xl rounded-br-sm bg-[#4A75F5] px-4 py-2.5 text-sm text-white shadow-xs leading-relaxed whitespace-pre-wrap">
                      {m.content}
                    </div>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className="animate-axis-msg group flex items-start gap-3"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                      <AxisLogo showWordmark={false} size={15} />
                    </div>
                    <div className="min-w-0 flex-1 max-w-[88%] space-y-2">
                      <div className="rounded-2xl rounded-tl-sm border border-border bg-background/70 px-4 py-3">
                        <FormattedAnswer content={m.content} />
                      </div>
                      <div className="flex items-center gap-2 px-1">
                        {m.source && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {m.source === "gemini" ? "Gemini" : "Data Engine"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(m.id, m.content)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground cursor-pointer"
                          aria-label="Copy response"
                        >
                          {copiedId === m.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#4A75F5]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              )}

              {loading && (
                <div className="animate-axis-msg flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                    <AxisLogo showWordmark={false} size={15} />
                  </div>
                  <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-border bg-background/70 px-4 py-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#4A75F5] animate-axis-dot" />
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#4A75F5] animate-axis-dot"
                        style={{ animationDelay: "160ms" }}
                      />
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#4A75F5] animate-axis-dot"
                        style={{ animationDelay: "320ms" }}
                      />
                    </span>
                    Analyzing your records...
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Sticky Composer */}
        <div className="border-t border-border bg-card px-4 sm:px-6 py-3.5">
          {messages.length > 0 && (
            <div className="mx-auto max-w-3xl mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {SUGGESTED_PROMPTS.slice(0, 4).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={loading}
                  onClick={() => ask(item.label)}
                  className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:border-[#4A75F5]/45 hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="mx-auto max-w-3xl flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 transition-shadow focus-within:border-[#4A75F5]/60 focus-within:ring-2 focus-within:ring-[#4A75F5]/20"
          >
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask about your consistency, neglected habits, or overdue tasks..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
              className="flex-1 bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 2}
              aria-label="Send question"
              className={cn(
                "flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg transition-all cursor-pointer",
                question.trim().length >= 2 && !loading
                  ? "bg-[#4A75F5] text-white hover:bg-[#335EE0] active:scale-95"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
