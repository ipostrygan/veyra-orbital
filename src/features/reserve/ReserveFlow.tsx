"use client";

import { useSearchParams } from "next/navigation";
import { type FormEvent, useCallback, useId, useMemo, useRef, useState } from "react";
import type { FieldErrors, Reservation } from "@/contracts";
import { CtaButton } from "@/components/ui/CtaLink";
import { Label, LiveDot } from "@/components/ui/Label";
import { createReservation } from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  canBoard,
  departuresIn,
  describeMission,
  experienceOf,
  formatPrice,
  formatSupplement,
  type Mission,
  missionQuery,
  parseMission,
  partyOf,
  quoteMission,
  seasonOf,
  type Slot,
  suiteOf,
  tierOf,
  withChoice,
} from "@/features/planner/mission";
import { SentenceBuilder } from "@/features/planner/SentenceBuilder";
import { useManifest } from "@/features/planner/useManifest";
import { Confirmation } from "./Confirmation";
import { DeparturePicker } from "./DeparturePicker";
import { Field, fieldControl } from "./Field";
import { TierPicker } from "./TierPicker";

type Status =
  | { readonly kind: "editing" }
  | { readonly kind: "sending" }
  | { readonly kind: "failed"; readonly message: string; readonly fields: FieldErrors }
  | { readonly kind: "booked"; readonly reservation: Reservation };

const text = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
};

/**
 * Step two: the mission from the planner, still editable, then a flight
 * and the lead guest's details, posted to POST /api/reservations. The
 * sentence keeps the URL in step, so a reload or a shared link reopens
 * the same plan.
 */
export function ReserveFlow() {
  const params = useSearchParams();
  const [mission, setMission] = useState<Mission>(() => parseMission(params));
  const [departureId, setDepartureId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "editing" });
  const { rates, ids, departures } = useManifest(true);
  // One key per booking attempt, reused on retries, so a double click or a flaky network can never book twice.
  const attempt = useRef<string | null>(null);
  const errorSummary = useId();

  const { guests } = partyOf(mission);
  const season = seasonOf(mission);
  const suite = suiteOf(mission);
  const experience = experienceOf(mission);
  const tier = tierOf(mission);
  const quote = quoteMission(mission, rates);
  const maxGuests = ids?.maxGuests[suite.cabinSlug] ?? Infinity;

  const { inSeason, alternatives } = useMemo(() => {
    const all = departures ?? [];
    const here = departuresIn(season, all);
    const later = all.filter((departure) => !here.includes(departure) && canBoard(departure, guests)).slice(0, 3);
    return { inSeason: here, alternatives: later };
  }, [departures, season, guests]);

  // The chosen flight, or else the first that can take the party.
  const offered = [...inSeason, ...alternatives];
  const chosen =
    offered.find((departure) => departure.id === departureId && canBoard(departure, guests)) ??
    offered.find((departure) => canBoard(departure, guests)) ??
    null;

  const choose = useCallback((slot: Slot, id: string) => {
    setMission((current) => {
      const next = withChoice(current, slot, id);
      window.history.replaceState(null, "", `?${missionQuery(next)}`);
      return next;
    });
    attempt.current = null;
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;
    const tierId = ids?.tierIds[tier.id];
    if (!ids || !tierId || !chosen) {
      setStatus({
        kind: "failed",
        message: !ids
          ? "We couldn't reach the manifest. Try again in a moment."
          : !tierId
            ? `${tier.name} isn't on the manifest yet. Choose another mission.`
            : "Choose a departure.",
        fields: {},
      });
      return;
    }
    const data = new FormData(event.currentTarget);
    const requests = [`Experience: ${experience.name}.`, text(data, "requests").trim()].filter(Boolean).join(" ");
    attempt.current ??= crypto.randomUUID();
    setStatus({ kind: "sending" });
    const result = await createReservation(
      {
        departureId: chosen.id,
        cabinTypeId: ids.cabinIds[suite.cabinSlug],
        tierId,
        guests,
        fullName: text(data, "fullName"),
        email: text(data, "email"),
        phone: text(data, "phone"),
        dateOfBirth: text(data, "dateOfBirth"),
        nationality: text(data, "nationality"),
        requests,
      },
      attempt.current,
    );
    if (result.ok) {
      attempt.current = null;
      setStatus({ kind: "booked", reservation: result.data });
      window.scrollTo({ top: 0 });
      return;
    }
    // A validation failure means nothing was booked: the next attempt can use a fresh key.
    if (result.status === 422) attempt.current = null;
    setStatus({ kind: "failed", message: result.error.message, fields: result.error.fields ?? {} });
  }

  if (status.kind === "booked") {
    return <Confirmation reservation={status.reservation} mission={mission} experienceUsd={quote.experienceUsd} />;
  }

  const fields = status.kind === "failed" ? status.fields : {};
  const sending = status.kind === "sending";

  return (
    <form onSubmit={submit} noValidate aria-describedby={status.kind === "failed" ? errorSummary : undefined}>
      <section aria-labelledby="mission-title" className="flex flex-col gap-6 border-b border-hairline pb-12">
        <Label tone="muted" id="mission-title">
          Your mission
        </Label>
        <TierPicker value={tier.id} onChange={(id) => choose("tier", id)} />
        <SentenceBuilder mission={mission} onChange={choose} className="max-w-[24ch] md:max-w-[30ch]" />
        {guests > maxGuests ? (
          <p className="label-mono text-accent">
            The {suite.name.toLowerCase()} sleeps {maxGuests}. Choose another suite or fewer guests.
          </p>
        ) : null}
      </section>

      <div className="grid gap-16 pt-12 lg:grid-cols-12 lg:gap-x-10">
        <div className="flex flex-col gap-16 lg:col-span-7">
          {departures ? (
            <DeparturePicker
              season={season}
              inSeason={inSeason}
              alternatives={alternatives}
              guests={guests}
              value={chosen?.id ?? null}
              onChange={setDepartureId}
              error={fields.departureId}
            />
          ) : (
            <Label className="inline-flex items-center gap-2">
              <LiveDot /> Loading live departures
            </Label>
          )}

          <fieldset className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            <legend className="label-mono mb-6 text-fg-muted">Lead guest</legend>
            <Field name="fullName" label="Full name" autoComplete="name" required error={fields.fullName} className="sm:col-span-2" />
            <Field name="email" label="Email" type="email" autoComplete="email" required error={fields.email} />
            <Field
              name="phone"
              label="Phone"
              type="tel"
              autoComplete="tel"
              placeholder="+44 20 7946 0958"
              required
              error={fields.phone}
            />
            <Field
              name="dateOfBirth"
              label="Date of birth"
              type="date"
              autoComplete="bday"
              required
              hint="Every guest is 18 or older"
              error={fields.dateOfBirth}
            />
            <Field
              name="nationality"
              label="Nationality"
              autoComplete="country"
              placeholder="GB"
              maxLength={2}
              required
              hint="Two-letter country code"
              error={fields.nationality}
              className="[&_input]:uppercase"
            />
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label htmlFor="field-requests" className="label-mono text-fg-muted">
                Anything we should know
              </label>
              <textarea
                id="field-requests"
                name="requests"
                rows={3}
                maxLength={900}
                aria-describedby="field-requests-hint"
                className={cn(fieldControl, "resize-y")}
              />
              <p id="field-requests-hint" className="label-mono text-fg-subtle">
                {experience.name} is noted for the concierge
              </p>
            </div>
          </fieldset>
        </div>

        <aside aria-label="Summary" className="lg:col-span-4 lg:col-start-9">
          <div className="flex flex-col gap-6 border-t border-hairline-strong pt-6 lg:sticky lg:top-[calc(var(--header-h)+2rem)]">
            <Label tone="muted">Estimate</Label>
            <p className="text-display-md font-medium tabular-nums">{formatPrice(quote.totalUsd)}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5">
              <dt className="label-mono text-fg-subtle">
                {tier.name} · {guests} × {quote.nights} nights
              </dt>
              <dd className="label-mono text-right text-fg-muted tabular-nums">{formatPrice(quote.stayUsd)}</dd>
              <dt className="label-mono text-fg-subtle">{suite.name}</dt>
              <dd className="label-mono text-right text-fg-muted tabular-nums">{formatSupplement(quote.suiteUsd)}</dd>
              <dt className="label-mono text-fg-subtle">{experience.name}</dt>
              <dd className="label-mono text-right text-fg-muted tabular-nums">
                {formatSupplement(quote.experienceUsd)}
              </dd>
            </dl>
            <p className="text-sm leading-relaxed text-fg-muted">
              Nothing is charged today. Your place is held while the concierge confirms your flight
              {quote.totalUsd === null ? ", your price" : ""} and {experience.name.toLowerCase()}.
            </p>

            {status.kind === "failed" ? (
              <p id={errorSummary} role="alert" className="label-mono text-accent">
                {status.message}
              </p>
            ) : null}

            <CtaButton type="submit" disabled={sending || guests > maxGuests} aria-describedby="mission-summary">
              {sending ? "Reserving…" : "Request reservation"}
            </CtaButton>
            <p id="mission-summary" className="sr-only">
              {describeMission(mission)}{" "}
              {quote.totalUsd === null ? "Priced on request." : `${formatPrice(quote.totalUsd)} in total.`}
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
}
