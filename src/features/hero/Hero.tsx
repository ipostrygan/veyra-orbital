import { CtaLink } from "@/components/ui/CtaLink";
import { IndexLabel, Label } from "@/components/ui/Label";
import { MaskText } from "@/components/ui/MaskText";
import { HeroVisual } from "./HeroVisual";

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-svh flex-col overflow-clip pt-(--header-h)"
    >
      <HeroVisual />

      <div className="container-page relative flex flex-1 flex-col justify-between gap-12 py-10 md:py-14">
        <div className="flex items-start justify-between">
          <IndexLabel index={1} />
          <Label className="text-right">
            408 km · 51.6° incl.
            <br />
            92 min / orbit
          </Label>
        </div>

        <div className="flex flex-col gap-10">
          <MaskText
            as="h1"
            id="hero-title"
            trigger="mount"
            delay={0.15}
            lines={["A week", "above the world"]}
            className="text-display-xl font-medium"
          />
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <p className="max-w-md text-lg leading-relaxed text-fg-muted">
              Seven days aboard a private station in low Earth orbit. Sixteen sunrises a day. First
              flights in 2031.
            </p>
            <CtaLink href="#booking">Reserve your week</CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
