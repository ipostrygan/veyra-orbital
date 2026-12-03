"use client";

import { cn } from "@/lib/cn";
import { type TierId, tiers } from "@/features/planner/mission";

type TierPickerProps = {
  readonly value: TierId;
  readonly onChange: (id: TierId) => void;
};

/**
 * The mission tier as a row of mono pills: native radios, so one tab stop
 * and arrow keys. The field name is the /reserve query key.
 */
export function TierPicker({ value, onChange }: TierPickerProps) {
  return (
    <div role="radiogroup" aria-label="Mission" className="flex flex-wrap gap-2">
      {tiers.map((tier) => (
        <label key={tier.id} className="cursor-pointer">
          <input
            type="radio"
            name="tier"
            value={tier.id}
            checked={value === tier.id}
            onChange={() => onChange(tier.id)}
            className="peer sr-only"
          />
          <span
            className={cn(
              "label-mono inline-flex h-9 items-center gap-2 rounded-full border border-hairline px-4 text-fg-subtle",
              "transition-[color,border-color,background-color,scale] duration-500 ease-out-expo",
              "hover:border-hairline-strong hover:text-fg-muted active:scale-[0.97]",
              "peer-checked:border-hairline-strong peer-checked:bg-surface-2 peer-checked:text-fg",
              "peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent",
            )}
          >
            {tier.name}
            <span className="text-fg-subtle">· {tier.nights} nights</span>
          </span>
        </label>
      ))}
    </div>
  );
}
