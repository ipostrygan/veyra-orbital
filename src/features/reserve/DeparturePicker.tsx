"use client";

import type { Departure } from "@/contracts";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import { canBoard, formatLaunchDay, type Season } from "@/features/planner/mission";

type DeparturePickerProps = {
  readonly season: Season;
  /** The season's departures, earliest first. */
  readonly inSeason: readonly Departure[];
  /** Departures in other windows that can take the party, offered when this one can't. */
  readonly alternatives: readonly Departure[];
  readonly guests: number;
  readonly value: string | null;
  readonly onChange: (id: string) => void;
  readonly error?: string;
};

const seatsLabel = (departure: Departure, guests: number): string => {
  if (departure.status === "sold_out" || departure.seatsRemaining === 0) return "Sold out";
  if (departure.status === "closed") return "Closed";
  if (departure.seatsRemaining < guests) return `${departure.seatsRemaining} left · too few`;
  return `${departure.seatsRemaining} ${departure.seatsRemaining === 1 ? "seat" : "seats"} left`;
};

/**
 * The flights in the chosen window as a radio list: code, launch day, pad
 * and live seats. Full flights stay listed but can't be chosen. If none in
 * the window can take the party, the next ones that can are offered.
 */
export function DeparturePicker({ season, inSeason, alternatives, guests, value, onChange, error }: DeparturePickerProps) {
  const open = inSeason.some((departure) => canBoard(departure, guests));
  const list = open ? inSeason : [...inSeason, ...alternatives];

  return (
    <fieldset aria-describedby={error ? "departure-error" : undefined} className="flex flex-col gap-4">
      <legend className="label-mono mb-4 text-fg-muted">Departure · {season.window}</legend>
      {!open ? (
        <p className="max-w-prose text-fg-muted">
          Every flight in {season.phrase} is full for {guests === 1 ? "one guest" : `${guests} guests`}. These are the next that can take you.
        </p>
      ) : null}
      <ul className="flex flex-col border-t border-hairline">
        {list.map((departure) => {
          const boardable = canBoard(departure, guests);
          return (
            <li key={departure.id} className="border-b border-hairline">
              <label
                className={cn(
                  "group grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-1 py-4 transition-colors duration-500 ease-out-expo",
                  "has-[:checked]:text-fg",
                  boardable ? "text-fg-muted hover:text-fg" : "cursor-not-allowed text-fg-subtle",
                )}
              >
                <input
                  type="radio"
                  name="departure"
                  value={departure.id}
                  checked={value === departure.id}
                  disabled={!boardable}
                  onChange={() => onChange(departure.id)}
                  className="peer sr-only"
                />
                {/* The radio's face: a ring that fills with orange when chosen. */}
                <span
                  aria-hidden
                  className="grid size-4 place-items-center rounded-full border border-hairline-strong transition-colors peer-checked:border-accent peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
                >
                  <span className={cn("size-2 rounded-full", value === departure.id ? "bg-accent" : "bg-transparent")} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-lg">{formatLaunchDay(departure.launchDate)}</span>
                  <Label>
                    {departure.code} · {departure.launchSite}
                  </Label>
                </span>
                <Label tone={boardable ? "muted" : "subtle"} className="tabular-nums">
                  {seatsLabel(departure, guests)}
                </Label>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p id="departure-error" className="label-mono text-accent">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
