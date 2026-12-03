import { CtaLink } from "@/components/ui/CtaLink";
import { IndexLabel, Label, LiveDot } from "@/components/ui/Label";
import { MaskText } from "@/components/ui/MaskText";

/** The closing chapter: the season in one line, and the way to /reserve. */
export function Booking() {
  return (
    <section id="booking" aria-labelledby="booking-title" className="bg-surface py-32 md:py-48">
      <div className="container-page flex flex-col gap-12">
        <div className="flex items-center justify-between">
          <IndexLabel index={5} />
          <Label tone="muted" className="inline-flex items-center gap-2">
            <LiveDot />
            Manifest open · 2031 season
          </Label>
        </div>
        <MaskText
          id="booking-title"
          lines={["Reserve", "your week"]}
          className="text-display-xl font-medium"
        />
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <p className="max-w-md text-lg leading-relaxed text-fg-muted">
            Twenty-four seats in the first season. A refundable deposit holds your place on the
            manifest.
          </p>
          <CtaLink href="/reserve">Start a reservation</CtaLink>
        </div>
      </div>
    </section>
  );
}
