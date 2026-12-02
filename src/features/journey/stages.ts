export type Stage = {
  readonly code: string;
  readonly title: string;
  readonly body: string;
  readonly telemetry: string;
};

export const stages: readonly Stage[] = [
  {
    code: "T+00:00",
    title: "Lift-off",
    body: "Eight and a half minutes from the pad to orbit, with your seat facing the sky.",
    telemetry: "0 → 7.8 km/s",
  },
  {
    code: "T+03:10",
    title: "Rendezvous",
    body: "A slow, precise approach. The station grows from a star to a home.",
    telemetry: "Δv 0.2 m/s",
  },
  {
    code: "T+03:40",
    title: "Docking",
    body: "Soft capture, hard seal, hatch open. Your crew is waiting with tea.",
    telemetry: "Port 02 · sealed",
  },
  {
    code: "D1 → D7",
    title: "Orbit",
    body: "Seven days, a hundred and twelve sunrises, and the whole planet out of the window.",
    telemetry: "408 km · 92 min",
  },
];
