import type { Tier as ApiTier } from "@/contracts";
import { seededRates, type TierId, tiers } from "@/domain/mission";

/** What a card shows from the API: the stay's length and its price per guest. */
export type MissionFigures = Pick<ApiTier, "nights" | "priceFromUsd">;

/** The editorial half of a mission, keyed by the API's tier slug. */
export type MissionStory = {
  readonly id: TierId;
  readonly name: string;
  /** One line under the name. */
  readonly summary: string;
  readonly features: readonly string[];
  readonly mostRequested: boolean;
};

export type MissionOffer = MissionStory & { readonly figures: MissionFigures };

export const missionStories: readonly MissionStory[] = [
  {
    id: "orbit",
    name: "Orbit",
    summary: "A week above the world, in a cabin of your own.",
    features: [
      "Private cabin with an Earth-facing window",
      "Twelve weeks of flight preparation",
      "Chef-prepared tasting menu in orbit",
      "Sixteen sunrises a day",
    ],
    mostRequested: false,
  },
  {
    id: "apogee",
    name: "Apogee",
    summary: "The long view, and a step outside.",
    features: [
      "Private window suite, edge-to-edge glass",
      "One guided spacewalk",
      "Priority cupola hours at sunrise",
      "Personal flight surgeon, training to recovery",
    ],
    mostRequested: true,
  },
  {
    id: "zenith",
    name: "Zenith",
    summary: "Ten nights and the whole top deck.",
    features: [
      "The entire top deck, for your party alone",
      "Launch window set around you",
      "Dedicated crew of four",
      "Ten nights, three more sunrises than most",
    ],
    mostRequested: false,
  },
];

/**
 * The same figures as `supabase/seed.sql` (via `seededRates` in the mission model). The
 * cards render with these, then take GET /api/tiers once the section is
 * near, so the layout never waits and still reads if the API is down.
 */
export const seededFigures: Readonly<Record<TierId, MissionFigures>> = Object.fromEntries(
  tiers.map((tier) => [tier.id, { nights: tier.nights, priceFromUsd: seededRates.tierPerGuestUsd[tier.id] }]),
) as Record<TierId, MissionFigures>;

/** Each story with its figures: live where the API listed the tier, seeded otherwise. */
export function joinMissions(live: readonly ApiTier[] | null): readonly MissionOffer[] {
  return missionStories.map((story) => {
    const tier = live?.find((candidate) => candidate.slug === story.id);
    return { ...story, figures: tier ? { nights: tier.nights, priceFromUsd: tier.priceFromUsd } : seededFigures[story.id] };
  });
}
