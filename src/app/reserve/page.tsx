import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Label } from "@/components/ui/Label";
import { LiveTelemetry } from "@/features/header/LiveTelemetry";
import { ReserveFlow } from "@/features/reserve/ReserveFlow";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Reserve your mission · ${site.name}`,
  description: "Choose your flight and hold your place on the manifest. Nothing is charged today.",
};

/**
 * /reserve?tier=…&suite=…&party=…&season=…&experience=…, opened from the
 * planner or a mission card.
 * The shell is static; the flow reads the query in the browser, inside
 * Suspense, so the page still prerenders.
 */
export default function ReservePage() {
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-hairline bg-bg/70 backdrop-blur-md">
        <div className="container-page flex h-(--header-h) items-center justify-between gap-6">
          <Link
            href="/#plan"
            className="label-mono whitespace-nowrap text-fg transition-colors duration-300 hover:text-fg-muted"
          >
            <span aria-hidden>← </span>
            <span className="sr-only">Back to </span>
            {site.name}
          </Link>
          <LiveTelemetry />
        </div>
      </header>
      <main id="main" className="container-page pt-[calc(var(--header-h)+4rem)] pb-32 md:pt-[calc(var(--header-h)+6rem)]">
        <div className="mb-6 flex items-center gap-4">
          <Label>Step 2 / 2</Label>
          <Label tone="muted">Reserve</Label>
        </div>
        <h1 className="mb-12 font-serif text-quote italic">Reserve your mission.</h1>
        <Suspense fallback={<Label>Opening your plan…</Label>}>
          <ReserveFlow />
        </Suspense>
      </main>
    </>
  );
}
