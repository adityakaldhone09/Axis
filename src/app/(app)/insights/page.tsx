import type { Metadata } from "next";
import { AiInsightsClient } from "@/components/insights/ai-insights-client";

export const metadata: Metadata = {
  title: "AI Insights",
  description: "Ask account-scoped questions about your habits, streaks, tasks, and deadlines.",
};

export default function InsightsPage() {
  return <AiInsightsClient />;
}
