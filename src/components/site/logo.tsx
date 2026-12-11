import { cn } from "@/lib/utils";

/** Militek mark + wordmark. Keep the mark in sync with public/favicon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden="true">
        <path
          d="M5 24 L5 7 L16 18 L27 7 L27 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
        <circle cx="16" cy="25" r="2.2" className="fill-heat-orange" />
      </svg>
      <span className="font-mono text-sm font-medium tracking-[0.28em]">MILITEK</span>
    </span>
  );
}
