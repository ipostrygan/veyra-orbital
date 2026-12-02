import { cn } from "@/lib/cn";

/** Giant, faint word behind a chapter. Purely decorative. */
export function BackgroundWord({ children, className }: { readonly children: string; readonly className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute select-none whitespace-nowrap font-sans font-semibold",
        "text-[clamp(8rem,32vw,36rem)] leading-none tracking-[-0.06em] text-fg/[0.03]",
        className,
      )}
    >
      {children}
    </span>
  );
}
