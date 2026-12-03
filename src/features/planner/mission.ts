import { z } from "zod";
import type { Departure } from "@/contracts";

/**
 * The mission a visitor plans in one sentence: four choices, each a slot.
 * The same model fills the sentence, prices it, serialises it into the
 * /reserve query string and parses it back there.
 */

export const suites = [
  { id: "dome", phrase: "a dome suite", name: "Dome suite", cabinSlug: "cupola-residence", facing: "Nadir" },
  { id: "window", phrase: "a window suite", name: "Window suite", cabinSlug: "horizon-suite", facing: "Horizon" },
  { id: "deck", phrase: "the top deck", name: "Top deck", cabinSlug: "zenith-room", facing: "Zenith" },
] as const;

export const parties = [
  { id: "1", phrase: "one", guests: 1 },
  { id: "2", phrase: "two", guests: 2 },
] as const;

/** Launch windows, as half-open UTC ranges [from, to). */
export const seasons = [
  { id: "spring-2031", phrase: "spring 2031", from: "2031-03-01", to: "2031-06-01", window: "Mar – May 2031" },
  { id: "autumn-2031", phrase: "autumn 2031", from: "2031-09-01", to: "2031-12-01", window: "Sep – Nov 2031" },
  { id: "2032", phrase: "2032", from: "2032-01-01", to: "2033-01-01", window: "Jan – Dec 2032" },
] as const;

/**
 * Experiences are arranged by the concierge on top of the stay, so they
 * are priced here, not by the reservations API, and travel to /reserve
 * as a request.
 */
export const experiences = [
  { id: "spacewalk", phrase: "a spacewalk", name: "Spacewalk", priceUsd: 1_200_000, perGuest: true },
  { id: "sunrise", phrase: "a sunrise ritual", name: "Sunrise ritual", priceUsd: 0, perGuest: false },
  { id: "silence", phrase: "total silence", name: "Total silence", priceUsd: 350_000, perGuest: false },
] as const;

export type Suite = (typeof suites)[number];
export type Party = (typeof parties)[number];
export type Season = (typeof seasons)[number];
export type Experience = (typeof experiences)[number];

export type SuiteId = Suite["id"];
export type PartyId = Party["id"];
export type SeasonId = Season["id"];
export type ExperienceId = Experience["id"];

export type Mission = {
  readonly suite: SuiteId;
  readonly party: PartyId;
  readonly season: SeasonId;
  readonly experience: ExperienceId;
};

export type Slot = keyof Mission;

export const defaultMission: Mission = {
  suite: "dome",
  party: "2",
  season: "autumn-2031",
  experience: "sunrise",
};

const ids = <T extends readonly { readonly id: string }[]>(options: T) =>
  options.map((option) => option.id) as [T[number]["id"], ...T[number]["id"][]];

/** A value that isn't one of the options falls back to the default, so a stale link still opens. */
const missionSchema = z.object({
  suite: z.enum(ids(suites)).catch(defaultMission.suite),
  party: z.enum(ids(parties)).catch(defaultMission.party),
  season: z.enum(ids(seasons)).catch(defaultMission.season),
  experience: z.enum(ids(experiences)).catch(defaultMission.experience),
});

type SearchParamsLike = { get(name: string): string | null };

/** Reads a mission from /reserve?suite=…&party=…&season=…&experience=… */
export function parseMission(params: SearchParamsLike): Mission {
  return missionSchema.parse({
    suite: params.get("suite") ?? undefined,
    party: params.get("party") ?? undefined,
    season: params.get("season") ?? undefined,
    experience: params.get("experience") ?? undefined,
  });
}

/** The mission with one slot changed; an id that isn't an option of that slot changes nothing. */
export function withChoice(mission: Mission, slot: Slot, id: string): Mission {
  const next = missionSchema.parse({ ...mission, [slot]: id });
  return next[slot] === id ? next : mission;
}

/** The query string /reserve reads back with `parseMission`. Same keys as the planner's form fields. */
export function missionQuery(mission: Mission): string {
  return new URLSearchParams(mission).toString();
}

const find = <T extends { readonly id: string }>(options: readonly T[], id: string): T => {
  const option = options.find((candidate) => candidate.id === id);
  if (!option) throw new Error(`Unknown option "${id}"`);
  return option;
};

export const suiteOf = (mission: Mission): Suite => find(suites, mission.suite);
export const partyOf = (mission: Mission): Party => find(parties, mission.party);
export const seasonOf = (mission: Mission): Season => find(seasons, mission.season);
export const experienceOf = (mission: Mission): Experience => find(experiences, mission.experience);

/** "Dome suite for two, autumn 2031, with a sunrise ritual." */
export function describeMission(mission: Mission): string {
  return `${suiteOf(mission).name} for ${partyOf(mission).phrase}, ${seasonOf(mission).phrase}, with ${experienceOf(mission).phrase}.`;
}

/* ------------------------------------------------------------------ */
/* Price                                                               */
/* ------------------------------------------------------------------ */

/** The figures a quote needs. The API owns them; `seededRates` mirrors supabase/seed.sql. */
export type Rates = {
  /** The Orbit tier, per guest: every planned mission starts from it. */
  readonly stayPerGuestUsd: number;
  /** Cabin supplement, once per reservation, by cabin slug. */
  readonly suiteSupplementUsd: Readonly<Record<Suite["cabinSlug"], number>>;
};

export const STAY_TIER_SLUG = "orbit";

export const seededRates: Rates = {
  stayPerGuestUsd: 4_800_000,
  suiteSupplementUsd: {
    "cupola-residence": 2_400_000,
    "horizon-suite": 1_100_000,
    "zenith-room": 250_000,
  },
};

export type Quote = {
  readonly guests: number;
  readonly stayUsd: number;
  readonly suiteUsd: number;
  readonly experienceUsd: number;
  readonly totalUsd: number;
};

/**
 * Stay and suite are what the reservations API will charge (tier price per
 * guest plus the cabin supplement); the experience is added on top.
 */
export function quoteMission(mission: Mission, rates: Rates): Quote {
  const { guests } = partyOf(mission);
  const experience = experienceOf(mission);
  const stayUsd = rates.stayPerGuestUsd * guests;
  const suiteUsd = rates.suiteSupplementUsd[suiteOf(mission).cabinSlug];
  const experienceUsd = experience.perGuest ? experience.priceUsd * guests : experience.priceUsd;
  return { guests, stayUsd, suiteUsd, experienceUsd, totalUsd: stayUsd + suiteUsd + experienceUsd };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const formatUsd = (amount: number): string => usd.format(amount);

/* ------------------------------------------------------------------ */
/* Departures                                                          */
/* ------------------------------------------------------------------ */

/** The season's departures, earliest first. */
export function departuresIn(season: Season, departures: readonly Departure[]): Departure[] {
  const from = Date.parse(`${season.from}T00:00:00Z`);
  const to = Date.parse(`${season.to}T00:00:00Z`);
  return departures
    .filter((departure) => {
      const launch = Date.parse(departure.launchDate);
      return launch >= from && launch < to;
    })
    .sort((a, b) => Date.parse(a.launchDate) - Date.parse(b.launchDate));
}

/** Whether a departure can still take the whole party. */
export const canBoard = (departure: Departure, guests: number): boolean =>
  departure.status === "open" && departure.seatsRemaining >= guests;

const day = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

/** "05 Sep 2031". */
export const formatLaunchDay = (iso: string): string => day.format(new Date(iso));
