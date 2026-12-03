"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canBoard, departuresIn, missionQuery, partyOf, seasonOf, seasons, type Slot, withChoice } from "@/features/planner/mission";
import type { Manifest } from "@/features/planner/useManifest";
import {
  type Draft,
  type FieldName,
  type FormErrors,
  fieldId,
  firstErrorField,
  firstIncompleteStep,
  type GuestDetails,
  type GuestField,
  noContext,
  type ValidationContext,
  validateField,
  validateStep,
} from "./form";
import { type Attempt, clearDraft, loadDraft, saveDraft } from "./storage";
import { parseStep, STEP_PARAM, type StepId, stepAt, stepIndex } from "./steps";

/** `?tier=…&suite=…&party=…&season=…&experience=…&step=…` */
const queryFor = (draft: Draft, step: StepId): string =>
  `?${missionQuery(draft.mission)}&${STEP_PARAM}=${step}`;

/** The launch window a flight falls in, so choosing a date keeps the mission's season true. */
const seasonOfLaunch = (launchDate: string): string | undefined => {
  const launch = Date.parse(launchDate);
  return seasons.find(
    (season) => launch >= Date.parse(`${season.from}T00:00:00Z`) && launch < Date.parse(`${season.to}T00:00:00Z`),
  )?.id;
};

const isEmpty = (value: string | boolean): boolean => (typeof value === "string" ? value.trim() === "" : !value);

/**
 * The reservation being filled in: the draft, its errors and the current
 * step. The URL holds the step (pushState, so Back walks the steps) and the
 * mission; the draft is mirrored to sessionStorage on every change.
 */
export function useReservation(manifest: Manifest) {
  const params = useSearchParams();
  const [initial] = useState(() => loadDraft(params));
  const [chosen, setDraft] = useState<Draft>(initial.draft);
  const [attempt, setAttempt] = useState<Attempt | null>(initial.attempt);
  const [errors, setErrors] = useState<FormErrors>({});
  /** Flights the API refused while booking: marked on step 1, never offered again this visit. */
  const [unavailable, setUnavailable] = useState<Readonly<Record<string, string>>>({});
  const [focusTarget, setFocusTarget] = useState<{ readonly field: FieldName } | null>(null);

  // Until the visitor picks a flight, the first one in the planned season
  // that can take the party is picked for them. Derived, not stored, so it
  // follows the season and the seats; once the API has refused a flight
  // nothing is picked silently again.
  const declined = Object.keys(unavailable).length > 0;
  const suggested = useMemo(() => {
    if (chosen.departureId || declined || !manifest.departures) return null;
    const { guests } = partyOf(chosen.mission);
    return departuresIn(seasonOf(chosen.mission), manifest.departures).find((departure) => canBoard(departure, guests))?.id ?? null;
  }, [chosen.departureId, chosen.mission, declined, manifest.departures]);
  const draft = useMemo(
    () => (suggested ? { ...chosen, departureId: suggested } : chosen),
    [chosen, suggested],
  );

  const context: ValidationContext = useMemo(
    () => ({ departures: manifest.departures, ids: manifest.ids, unavailable }),
    [manifest.departures, manifest.ids, unavailable],
  );

  // The step asked for, unless an earlier one is incomplete: a deep link to
  // ?step=confirm with an empty draft opens the first step that needs work.
  // Only the shape of the draft is checked here, so live seat counts
  // arriving never move the visitor; those are checked on Continue.
  const requested = parseStep(params.get(STEP_PARAM));
  const reachable = firstIncompleteStep(draft, { ...noContext, unavailable });
  const step = stepIndex(requested) <= stepIndex(reachable) ? requested : reachable;
  const held = params.has("held");

  // Keep the URL true to the step and mission without adding history entries.
  useEffect(() => {
    if (held) return;
    const query = queryFor(draft, step);
    if (window.location.search !== query) window.history.replaceState(null, "", query);
  }, [draft, step, held]);

  // Once the seat is held the draft is cleared, and must not be written back.
  const finished = useRef(false);
  useEffect(() => {
    if (!finished.current) saveDraft(draft, attempt);
  }, [draft, attempt]);

  /** The seat is held: forget the draft and its key for good. */
  const finish = useCallback(() => {
    finished.current = true;
    clearDraft();
  }, []);

  // Focus moves after the error has rendered, so it is announced with the
  // field. If the error is on another step, it waits for that step to mount.
  const focused = useRef<object | null>(null);
  useEffect(() => {
    if (!focusTarget || focused.current === focusTarget) return;
    const control = document.getElementById(fieldId(focusTarget.field));
    if (!control) return;
    focused.current = focusTarget;
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [focusTarget, step]);

  /** Sets the draft, and re-checks any field already showing an error so it clears as soon as it's fixed. */
  const update = useCallback(
    (next: Draft) => {
      setDraft(next);
      setErrors((current) => {
        const refreshed: FormErrors = {};
        for (const field of Object.keys(current) as FieldName[]) {
          const error = validateField(field, next, context);
          if (error) refreshed[field] = error;
        }
        return refreshed;
      });
    },
    [context],
  );

  const goTo = useCallback(
    (target: StepId) => {
      if (target === step) return;
      window.history.pushState(null, "", queryFor(draft, target));
    },
    [draft, step],
  );

  const chooseSlot = useCallback(
    (slot: Slot, id: string) => update({ ...draft, mission: withChoice(draft.mission, slot, id) }),
    [draft, update],
  );

  const chooseDeparture = useCallback(
    (id: string) => {
      const departure = manifest.departures?.find((candidate) => candidate.id === id);
      const season = departure ? seasonOfLaunch(departure.launchDate) : undefined;
      update({
        ...draft,
        departureId: id,
        mission: season ? withChoice(draft.mission, "season", season) : draft.mission,
      });
    },
    [draft, manifest.departures, update],
  );

  const setGuest = useCallback(
    <K extends GuestField>(field: K, value: GuestDetails[K]) =>
      update({ ...draft, guest: { ...draft.guest, [field]: value } }),
    [draft, update],
  );

  /** On blur: a field the visitor has typed into (or that already shows an error) is checked. */
  const blur = useCallback(
    (field: FieldName) => {
      const value = field in draft.guest ? draft.guest[field as GuestField] : "";
      if (isEmpty(value) && !errors[field]) return;
      const error = validateField(field, draft, context);
      setErrors((current) => {
        const rest = { ...current };
        delete rest[field];
        return error ? { ...rest, [field]: error } : rest;
      });
    },
    [draft, errors, context],
  );

  /** Shows errors and focuses the first. */
  const reveal = useCallback((found: FormErrors) => {
    setErrors((current) => ({ ...current, ...found }));
    const field = firstErrorField(found);
    if (field) setFocusTarget({ field });
  }, []);

  /** Validates the step; moves on if it's complete, otherwise shows its errors. */
  const next = useCallback(() => {
    const found = validateStep(step, draft, context);
    if (Object.keys(found).length > 0) {
      reveal(found);
      return;
    }
    goTo(stepAt(stepIndex(step) + 1).id);
  }, [step, draft, context, reveal, goTo]);

  const back = useCallback(() => goTo(stepAt(stepIndex(step) - 1).id), [step, goTo]);

  /** A flight the API turned down: marked on step 1 and deselected. */
  const markUnavailable = useCallback((id: string, reason: string) => {
    setUnavailable((current) => ({ ...current, [id]: reason }));
    // Functional: this runs after an await, when the draft in scope may be stale.
    setDraft((current) => (current.departureId === id ? { ...current, departureId: null } : current));
  }, []);

  return {
    draft,
    errors,
    step,
    reachable,
    context,
    attempt,
    setAttempt,
    goTo,
    next,
    back,
    chooseSlot,
    chooseDeparture,
    setGuest,
    blur,
    reveal,
    markUnavailable,
    finish,
  } as const;
}

export type ReservationForm = ReturnType<typeof useReservation>;
