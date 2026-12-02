"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

type MaskRevealOptions = {
  /** "mount" plays immediately (hero); "scroll" waits for the viewport. */
  readonly trigger?: "mount" | "scroll";
  readonly delay?: number;
  readonly stagger?: number;
};

/**
 * Masked line reveal: every `.mask-line > *` inside the returned ref
 * slides up from beneath its clipping parent. Reduced motion: no-op.
 */
export function useMaskReveal<T extends HTMLElement>({
  trigger = "scroll",
  delay = 0,
  stagger = 0.09,
}: MaskRevealOptions = {}) {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const lines = root.querySelectorAll<HTMLElement>(".mask-line > *");
      if (lines.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(lines, {
          yPercent: 115,
          duration: 1.3,
          ease: "expo.out",
          delay,
          stagger,
          scrollTrigger:
            trigger === "scroll" ? { trigger: root, start: "top 85%", once: true } : undefined,
        });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [trigger, delay, stagger] },
  );

  return ref;
}
