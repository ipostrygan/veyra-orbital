"use client";

import { useRef } from "react";
import { gsap, MOTION_OK, MOTION_REDUCED, useGSAP } from "@/lib/gsap";

/** Pinning needs room: below this width chapters scroll normally. */
const PIN_MIN_WIDTH = "(min-width: 48rem)";
const CAN_PIN = `${MOTION_OK} and ${PIN_MIN_WIDTH}`;
const CANNOT_PIN = `${MOTION_REDUCED}, (max-width: 47.99rem)`;

type ScrollChapterOptions = {
  /** Scroll distance the chapter stays pinned for, in viewport heights. */
  readonly length?: number;
  /** Builds the scrubbed timeline. Runs inside the chapter's GSAP context. */
  readonly build: (timeline: gsap.core.Timeline, root: HTMLElement) => void;
};

/**
 * A full-bleed chapter pinned while its timeline scrubs with scroll.
 * Reduced motion or narrow screens: no pin, the timeline jumps to its end state.
 */
export function useScrollChapter<T extends HTMLElement>({ length = 1.5, build }: ScrollChapterOptions) {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add(CAN_PIN, () => {
        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: () => `+=${window.innerHeight * length}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
        build(timeline, root);
      });
      mm.add(CANNOT_PIN, () => {
        const timeline = gsap.timeline({ paused: true });
        build(timeline, root);
        timeline.progress(1);
      });
      return () => mm.revert();
    },
    // `build` is expected to be stable (module-level or memoised).
    { scope: ref, dependencies: [length] },
  );

  return ref;
}
