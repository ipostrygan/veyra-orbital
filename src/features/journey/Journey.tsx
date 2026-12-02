"use client";

import { BackgroundWord } from "@/components/ui/BackgroundWord";
import { IndexLabel, Label } from "@/components/ui/Label";
import { Rule } from "@/components/ui/Rule";
import { useScrollChapter } from "@/hooks/useScrollChapter";
import { stages } from "./stages";

/** Progress rule fills while each stage brightens in turn. */
function buildJourney(timeline: gsap.core.Timeline, root: HTMLElement): void {
  const items = root.querySelectorAll<HTMLElement>("[data-stage]");
  const progress = root.querySelector<HTMLElement>("[data-progress]");

  if (progress) timeline.fromTo(progress, { scaleX: 0 }, { scaleX: 1, duration: items.length }, 0);
  items.forEach((item, index) => {
    timeline.fromTo(item, { opacity: 0.25, y: 24 }, { opacity: 1, y: 0, duration: 0.6 }, index);
  });
}

export function Journey() {
  const ref = useScrollChapter<HTMLElement>({ length: 2, build: buildJourney });

  return (
    <section
      ref={ref}
      id="journey"
      aria-labelledby="journey-title"
      className="relative isolate flex min-h-svh flex-col justify-center overflow-clip bg-surface py-24"
    >
      <BackgroundWord className="-bottom-[0.12em] left-1/2 -translate-x-1/2">Ascent</BackgroundWord>

      <div className="container-page flex flex-col gap-16">
        <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-4">
            <IndexLabel index={2} />
            <h2 id="journey-title" className="font-serif text-quote italic">
              Three hours and forty minutes
            </h2>
          </div>
          <Label tone="muted">From pad to hatch</Label>
        </header>

        <div className="relative">
          <Rule />
          <div data-progress className="absolute inset-x-0 top-0 h-px origin-left bg-accent" />
        </div>

        <ol className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((stage) => (
            <li key={stage.title} data-stage className="flex flex-col gap-4">
              <Label tone="accent" className="tabular-nums">
                {stage.code}
              </Label>
              <h3 className="text-[clamp(1.75rem,2.6vw,2.75rem)] leading-none font-medium tracking-[-0.035em]">
                {stage.title}
              </h3>
              <p className="max-w-xs leading-relaxed text-fg-muted">{stage.body}</p>
              <Label className="tabular-nums">{stage.telemetry}</Label>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
