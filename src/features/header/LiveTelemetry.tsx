"use client";

import { Label, LiveDot } from "@/components/ui/Label";
import { useNow } from "@/hooks/useNow";
import { site } from "@/lib/site";
import { formatCountdown, formatUtcClock, getCountdown } from "@/lib/time";

/**
 * Live UTC clock and T-minus counter. Ticks every second, so neither
 * is an aria-live region; screen readers get a static description.
 * Before hydration both render fixed-width placeholders (no layout shift).
 */
export function LiveTelemetry() {
  const now = useNow();
  const clock = now ? formatUtcClock(now) : "--:--:--";
  const countdown = now ? formatCountdown(getCountdown(now, site.firstLaunch)) : "T-----:--:--:--";

  return (
    <div className="flex items-center gap-6 tabular-nums">
      <Label tone="muted" className="hidden md:inline-flex md:items-center md:gap-2">
        <span className="text-fg-subtle">UTC</span>
        <time dateTime={now?.toISOString()}>{clock}</time>
      </Label>
      <Label
        tone="muted"
        className="inline-flex items-center gap-2"
        aria-label={`Countdown to first launch on ${site.firstLaunch.toUTCString()}`}
      >
        <LiveDot />
        <span aria-hidden>{countdown}</span>
      </Label>
    </div>
  );
}
