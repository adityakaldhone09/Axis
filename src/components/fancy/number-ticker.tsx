"use client";

import * as React from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Adapted from fancycomponents.dev (text/basic-number-ticker)
 * to reuse framer-motion and respect prefers-reduced-motion.
 */
export function NumberTicker({
  value,
  decimals = 0,
  suffix = "",
  duration = 0.65,
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const count = useMotionValue(shouldReduceMotion ? value : 0);
  const formatted = useTransform(count, (latest) => {
    const fixed = Number(latest.toFixed(decimals));
    return `${fixed}${suffix}`;
  });

  React.useEffect(() => {
    if (shouldReduceMotion) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, {
      duration,
      type: "tween",
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [count, value, duration, shouldReduceMotion]);

  return (
    <motion.span className={cn("tabular-nums", className)}>
      {formatted}
    </motion.span>
  );
}
