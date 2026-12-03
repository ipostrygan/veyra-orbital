"use client";

import { useEffect, useState } from "react";
import type { CabinType, Departure, Tier } from "@/contracts";
import { getCabinTypes, getDepartures, getTiers } from "@/lib/api";
import { type Rates, type Suite, seededRates, suites, type TierId, tiers as missionTiers } from "./mission";

/** The ids a reservation is made with; null until the API has answered. */
export type CatalogIds = {
  /** By tier slug. A tier the API didn't list is missing, and can't be booked. */
  readonly tierIds: Readonly<Partial<Record<TierId, string>>>;
  readonly cabinIds: Readonly<Record<Suite["cabinSlug"], string>>;
  /** Most guests each suite takes. */
  readonly maxGuests: Readonly<Record<Suite["cabinSlug"], number>>;
};

export type Manifest = {
  readonly rates: Rates;
  readonly ids: CatalogIds | null;
  /** Null until GET /api/departures answers (or if it fails): seat counts are never guessed. */
  readonly departures: readonly Departure[] | null;
  /** True once any figure on screen came from the API. */
  readonly live: boolean;
};

const seeded: Manifest = { rates: seededRates, ids: null, departures: null, live: false };

/** Seeded rates with whatever the API returned laid over them. */
function toRates(tiers: readonly Tier[] | null, cabins: readonly CabinType[] | null): Rates {
  const perGuest = { ...seededRates.tierPerGuestUsd };
  for (const { id } of missionTiers) {
    const tier = tiers?.find((candidate) => candidate.slug === id);
    if (tier) perGuest[id] = tier.priceFromUsd;
  }
  const supplement = { ...seededRates.suiteSupplementUsd };
  for (const suite of suites) {
    const cabin = cabins?.find((candidate) => candidate.slug === suite.cabinSlug);
    if (cabin) supplement[suite.cabinSlug] = cabin.priceModifierUsd;
  }
  return { tierPerGuestUsd: perGuest, suiteSupplementUsd: supplement };
}

/** Ids for the tiers and the three suites, if the API listed the suites and at least one tier. */
function toIds(tiers: readonly Tier[] | null, cabins: readonly CabinType[] | null): CatalogIds | null {
  const tierIds: Partial<Record<TierId, string>> = {};
  for (const { id } of missionTiers) {
    const tier = tiers?.find((candidate) => candidate.slug === id);
    if (tier) tierIds[id] = tier.id;
  }
  const matched = suites.map((suite) => cabins?.find((cabin) => cabin.slug === suite.cabinSlug));
  if (Object.keys(tierIds).length === 0 || matched.some((cabin) => !cabin)) return null;
  const found = matched.filter((cabin): cabin is CabinType => cabin !== undefined);
  const bySlug = <T,>(pick: (cabin: CabinType) => T) =>
    Object.fromEntries(found.map((cabin) => [cabin.slug, pick(cabin)])) as Record<Suite["cabinSlug"], T>;
  return { tierIds, cabinIds: bySlug((cabin) => cabin.id), maxGuests: bySlug((cabin) => cabin.maxGuests) };
}

/**
 * Live prices, seats and catalogue ids for the planner and /reserve. Starts from the seeded figures
 * and asks the API only once `enabled` (the section is near), so the price
 * is on screen at first paint and still reads if the API is down.
 */
export function useManifest(enabled: boolean): Manifest {
  const [manifest, setManifest] = useState<Manifest>(seeded);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void Promise.all([getTiers(), getCabinTypes(), getDepartures()]).then(([tiers, cabins, departures]) => {
      if (cancelled) return;
      if (!tiers.ok && !cabins.ok && !departures.ok) {
        console.warn("Planner: showing seeded prices,", tiers.error.message);
        return;
      }
      setManifest({
        rates: toRates(tiers.ok ? tiers.data : null, cabins.ok ? cabins.data : null),
        ids: toIds(tiers.ok ? tiers.data : null, cabins.ok ? cabins.data : null),
        departures: departures.ok ? departures.data : null,
        live: true,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return manifest;
}
