import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface EmptyStateProps {
  title: string;
  description: string;
  icons?: LucideIcon[];
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

/**
 * Adapted from 21st.dev (@serafimcloud/empty-state) for Axis design tokens.
 */
export function EmptyState({
  title,
  description,
  icons = [],
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "group w-full rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center transition-colors hover:border-[#4A75F5]/40 hover:bg-[#4A75F5]/[0.02]",
        className
      )}
    >
      {icons.length > 0 && (
        <div className="mb-5 flex justify-center isolate">
          {icons.length === 3 ? (
            <>
              <div className="relative left-2.5 top-1.5 grid size-11 -rotate-6 place-items-center rounded-xl border border-border bg-background shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-3 group-hover:-rotate-12">
                {React.createElement(icons[0], {
                  className: "h-5 w-5 text-muted-foreground",
                })}
              </div>
              <div className="relative z-10 grid size-11 place-items-center rounded-xl border border-[#4A75F5]/25 bg-[#4A75F5]/10 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5">
                {React.createElement(icons[1], {
                  className: "h-5 w-5 text-[#4A75F5]",
                })}
              </div>
              <div className="relative right-2.5 top-1.5 grid size-11 rotate-6 place-items-center rounded-xl border border-border bg-background shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-3 group-hover:rotate-12">
                {React.createElement(icons[2], {
                  className: "h-5 w-5 text-muted-foreground",
                })}
              </div>
            </>
          ) : (
            <div className="grid size-11 place-items-center rounded-xl border border-[#4A75F5]/25 bg-[#4A75F5]/10 shadow-xs">
              {React.createElement(icons[0], {
                className: "h-5 w-5 text-[#4A75F5]",
              })}
            </div>
          )}
        </div>
      )}
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && (
        <Button onClick={action.onClick} size="sm" className="mt-5">
          {action.label}
        </Button>
      )}
    </div>
  );
}
