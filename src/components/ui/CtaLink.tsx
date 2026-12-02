import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

type CtaLinkProps = ComponentPropsWithoutRef<"a"> & {
  readonly variant?: "accent" | "ghost";
};

/**
 * Pill CTA with its square arrow button. One link, one focus target:
 * the arrow is decorative and moves with the pill on hover and press.
 */
export function CtaLink({ variant = "accent", className, children, ...props }: CtaLinkProps) {
  const accent = variant === "accent";
  return (
    <a
      {...props}
      className={cn(
        "group inline-flex items-stretch gap-1 rounded-full outline-offset-4 select-none",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex h-12 items-center rounded-full px-6 text-sm font-medium tracking-tight",
          "transition-[background-color,color,transform] duration-500 ease-out-expo",
          "group-active:scale-[0.98]",
          accent
            ? "bg-accent text-bg group-hover:bg-accent-hover"
            : "border border-hairline-strong text-fg group-hover:bg-surface-2",
        )}
      >
        {children}
      </span>
      <span
        aria-hidden
        className={cn(
          "grid size-12 place-items-center overflow-hidden rounded-sm",
          "transition-[background-color,transform] duration-500 ease-out-expo",
          "group-active:scale-[0.96]",
          accent
            ? "bg-accent text-bg group-hover:bg-accent-hover"
            : "border border-hairline-strong text-fg group-hover:bg-surface-2",
        )}
      >
        <ArrowIcon />
      </span>
    </a>
  );
}

function ArrowIcon() {
  return (
    <span className="relative block size-4 overflow-hidden">
      {[0, 1].map((copy) => (
        <svg
          key={copy}
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className={cn(
            "absolute inset-0 size-4 transition-transform duration-700 ease-out-expo",
            copy === 0
              ? "group-hover:translate-x-full group-hover:-translate-y-full"
              : "-translate-x-full translate-y-full group-hover:translate-0",
          )}
        >
          <path d="M4 12 12 4M5.5 4H12v6.5" />
        </svg>
      ))}
    </span>
  );
}
