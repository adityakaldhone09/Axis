import { Target } from "lucide-react";
import { HABIT_ICONS } from "@/lib/habits/constants";

export function HabitIcon({
  name,
  className = "h-4 w-4",
  color,
}: {
  name: string;
  className?: string;
  color?: string;
}) {
  const Icon = HABIT_ICONS[name] ?? Target;
  return <Icon className={className} style={color ? { color } : undefined} />;
}
