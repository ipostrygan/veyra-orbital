export type QualityTier = "full" | "lite";

export type SceneQuality = {
  readonly tier: QualityTier;
  /** Sphere width segments (height segments are half). */
  readonly segments: number;
  readonly stars: number;
  readonly dpr: readonly [number, number];
  readonly antialias: boolean;
};

const TIERS: Record<QualityTier, SceneQuality> = {
  full: { tier: "full", segments: 192, stars: 1400, dpr: [1, 1.75], antialias: true },
  lite: { tier: "lite", segments: 72, stars: 450, dpr: [1, 1.5], antialias: false },
};

/** Phones and small tablets: lower-poly sphere, 1K textures, fewer stars. */
const LITE = "(max-width: 47.99rem), (pointer: coarse) and (max-width: 63.99rem)";

/** Browser only: decided once, when the scene mounts. */
export function getSceneQuality(): SceneQuality {
  return window.matchMedia(LITE).matches ? TIERS.lite : TIERS.full;
}
