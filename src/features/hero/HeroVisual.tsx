"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { HorizonLight } from "./HorizonLight";
import { useHorizonHandoff } from "./useHorizonHandoff";

/** One loader, shared by next/dynamic and the intro's progress tracking. */
const loadPlanetScene = () => import("./PlanetScene");

const PlanetScene = dynamic(loadPlanetScene, { ssr: false, loading: () => <Fallback /> });

/** Static glow shown during SSR and while three.js loads. */
function Fallback() {
  return (
    <div
      aria-hidden
      className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_70%_45%_at_50%_100%,rgb(127_168_255/0.18),transparent_70%)]"
    />
  );
}

/**
 * Exactly one viewport tall, so its centre (where the planet's limb and the
 * horizon light sit) matches the intro's launch point at 50svh.
 */
export function HeroVisual() {
  const reducedMotion = usePrefersReducedMotion();
  const { ref, rise, onSceneReady } = useHorizonHandoff<HTMLDivElement>(loadPlanetScene);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-svh">
      <Suspense fallback={<Fallback />}>
        <PlanetScene animate={!reducedMotion} rise={rise} onReady={onSceneReady} />
      </Suspense>
      <HorizonLight ref={ref} />
    </div>
  );
}
