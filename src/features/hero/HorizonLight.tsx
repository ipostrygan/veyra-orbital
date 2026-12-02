import type { Ref } from "react";

/**
 * Sunrise on the planet's limb, centred at 50svh where the limb sits.
 * The core is the intro's launch point, pixel for pixel (same utility,
 * same position), which is what makes the hand-off seamless.
 */
export function HorizonLight({ ref }: { readonly ref?: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="absolute top-1/2 left-1/2">
      <span
        data-horizon="bloom"
        className="absolute top-0 left-0 block h-[45svh] w-[min(130vw,100rem)] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(ellipse_50%_50%_at_50%_50%,rgb(255_90_31/0.14),rgb(255_90_31/0.04)_45%,transparent_70%)]"
      />
      <span
        data-horizon="flare"
        className="absolute top-0 left-0 block h-px w-[min(92vw,72rem)] -translate-x-1/2 -translate-y-1/2 bg-[linear-gradient(90deg,transparent,rgb(255_90_31/0.35)_30%,rgb(255_150_110/0.95)_50%,rgb(255_90_31/0.35)_70%,transparent)]"
      />
      <span className="launch-point absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2" />
    </div>
  );
}
