const pad = (value: number, length = 2): string =>
  String(value).padStart(length, "0");

/** "14:07:32" in UTC. */
export function formatUtcClock(date: Date): string {
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export type Countdown = {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
};

export function getCountdown(from: Date, to: Date): Countdown {
  const total = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  };
}

/** "T-1570:04:12:09" (days:hours:minutes:seconds). */
export function formatCountdown({ days, hours, minutes, seconds }: Countdown): string {
  return `T-${pad(days, 4)}:${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** Index label like "001 / ’31". */
export function formatIndex(index: number, year = 31): string {
  return `${pad(index, 3)} / ’${pad(year)}`;
}
