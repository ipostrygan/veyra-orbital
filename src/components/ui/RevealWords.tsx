"use client";

import type { ElementType } from "react";
import { useWordReveal } from "@/hooks/useWordReveal";

type RevealWordsProps = {
  readonly as?: ElementType;
  readonly text: string;
  readonly className?: string;
};

/** Paragraph whose words brighten from muted to full as it scrolls through. */
export function RevealWords({ as: Tag = "p", text, className }: RevealWordsProps) {
  const ref = useWordReveal<HTMLElement>();
  const words = text.split(/\s+/);
  return (
    <Tag ref={ref} className={className}>
      {words.map((word, index) => (
        <span key={index} data-word>
          {word}
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
