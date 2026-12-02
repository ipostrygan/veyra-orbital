"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** House motion: expo.out, 0.9–1.4s, nothing bouncy. */
gsap.defaults({ ease: "expo.out", duration: 1.1 });

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const MOTION_REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Wraps a callback that fires later (an event, a promise) so the tweens it
 * creates join `context` and are reverted with it. No-op once reverted.
 */
export function deferInContext(context: gsap.Context, callback: () => void): () => void {
  return () => {
    if (!context.isReverted) context.add(callback);
  };
}

export { gsap, ScrollTrigger, useGSAP };
