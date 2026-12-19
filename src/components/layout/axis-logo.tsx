import Image from "next/image";
import { cn } from "@/lib/utils";

export function AxisLogo({
  variant = "auto",
  size = 28,
  showWordmark = true,
  className,
  wordmarkClassName,
}: {
  /** "auto" adapts to light/dark theme; "dark" forces white mark for dark surfaces like the black sidebar. */
  variant?: "auto" | "light" | "dark";
  size?: number;
  showWordmark?: boolean;
  className?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {variant === "dark" && (
        <Image
          src="/axis-mark-dark.png"
          alt="Axis logo"
          width={size}
          height={size}
          className="shrink-0 object-contain"
          priority
        />
      )}
      {variant === "light" && (
        <Image
          src="/axis-mark-light.png"
          alt="Axis logo"
          width={size}
          height={size}
          className="shrink-0 object-contain"
          priority
        />
      )}
      {variant === "auto" && (
        <>
          <Image
            src="/axis-mark-light.png"
            alt="Axis logo"
            width={size}
            height={size}
            className="shrink-0 object-contain dark:hidden"
            priority
          />
          <Image
            src="/axis-mark-dark.png"
            alt="Axis logo"
            width={size}
            height={size}
            className="hidden shrink-0 object-contain dark:block"
            priority
          />
        </>
      )}
      {showWordmark && (
        <span
          className={cn(
            "font-semibold tracking-tight text-base",
            variant === "dark" && "text-white",
            wordmarkClassName
          )}
        >
          Axis
        </span>
      )}
    </span>
  );
}
