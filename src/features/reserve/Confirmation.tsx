"use client";

import { useEffect, useRef } from "react";
import type { Reservation } from "@/contracts";
import { CtaLink } from "@/components/ui/CtaLink";
import { Label, LiveDot } from "@/components/ui/Label";
import { experienceOf, formatLaunchDay, formatUsd, type Mission } from "@/features/planner/mission";

type ConfirmationProps = {
  readonly reservation: Reservation;
  readonly mission: Mission;
  readonly experienceUsd: number;
};

/** The booked reservation, as the API returned it. Focus moves to the heading so it is announced. */
export function Confirmation({ reservation, mission, experienceUsd }: ConfirmationProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const experience = experienceOf(mission);

  const rows = [
    { label: "Reference", value: reservation.reference },
    { label: "Flight", value: `${reservation.departure.code} · ${formatLaunchDay(reservation.departure.launchDate)}` },
    { label: "From", value: reservation.departure.launchSite },
    { label: "Suite", value: `${reservation.cabin.name} · ${reservation.guests} ${reservation.guests === 1 ? "guest" : "guests"}` },
    {
      label: "Stay",
      value: reservation.totalPriceUsd === null ? "Quoted by the concierge" : formatUsd(reservation.totalPriceUsd),
    },
    { label: experience.name, value: experienceUsd === 0 ? "Included" : `+${formatUsd(experienceUsd)}` },
  ];

  return (
    <section aria-labelledby="confirmation-title" className="flex flex-col gap-12">
      <Label tone="muted" className="inline-flex items-center gap-2">
        <LiveDot /> {reservation.status === "confirmed" ? "Confirmed" : "On the manifest · pending"}
      </Label>
      <h2 ref={heading} tabIndex={-1} id="confirmation-title" className="text-display-lg font-medium outline-none">
        See you in orbit,
        <br />
        <span className="font-serif font-normal italic">{reservation.leadGuest.fullName.split(" ")[0]}.</span>
      </h2>
      <dl className="grid max-w-2xl grid-cols-[auto_1fr] gap-x-10 gap-y-3 border-t border-hairline pt-6">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="label-mono text-fg-subtle">{row.label}</dt>
            <dd className="label-mono text-fg tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="max-w-prose text-lg leading-relaxed text-fg-muted">
        We have written to {reservation.leadGuest.emailMasked}. Keep your reference: it is all you need to look
        the reservation up.
      </p>
      <CtaLink href="/" variant="ghost" className="self-start">
        Back to the station
      </CtaLink>
    </section>
  );
}
