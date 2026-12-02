"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const PlanetScene = dynamic(() => import("./PlanetScene"), { ssr: false, loading: () => <Fallback /> });

/** Static glow shown during SSR and while three.js loads. */
function Fallback() {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_70%_45%_at_50%_100%,rgb(127_168_255/0.18),transparent_70%)]"
    />
  );
}

export function HeroVisual() {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <Suspense fallback={<Fallback />}>
        <PlanetScene animate={!reducedMotion} />
      </Suspense>
    </div>
  );
}
