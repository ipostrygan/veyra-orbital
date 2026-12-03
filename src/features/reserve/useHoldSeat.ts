"use client";

import { useCallback, useRef, useState } from "react";
import type { Reservation } from "@/contracts";
import { findDeparture } from "@/domain/mission";
import { createReservation } from "@/lib/api";
import type { Manifest } from "@/domain/useManifest";
import { earliestStep, fromServerFields, toReservationInput, validateStep } from "./form";
import type { ReservationForm } from "./useReservation";

export type HoldStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "sending" }
  /** Nothing was lost: the draft and the idempotency key are kept, so a retry can't book twice. */
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "held"; readonly reservation: Reservation };

/** Shown on step 1 when the flight filled up between choosing it and submitting. */
export type SoldOutNotice = { readonly headline: string; readonly detail?: string };

/**
 * Submits the reservation. One idempotency key per body: a retry of the
 * same details (a double click, a dropped connection, a reload mid-request)
 * reuses it, so the server replays the first booking instead of making a
 * second. A changed body, or an answer that proves nothing was booked
 * (422, 409), gets a fresh key next time.
 */
export function useHoldSeat(form: ReservationForm, manifest: Manifest) {
  const [status, setStatus] = useState<HoldStatus>({ kind: "idle" });
  const [notice, setNotice] = useState<SoldOutNotice | null>(null);
  const sending = useRef(false);

  const submit = useCallback(async () => {
    if (sending.current) return;
    const { draft, context, attempt, setAttempt, reveal, goTo, markUnavailable } = form;

    const found = validateStep("confirm", draft, context);
    const step = earliestStep(found);
    if (step) {
      goTo(step);
      reveal(found);
      return;
    }
    const input = toReservationInput(draft, manifest.ids);
    if (!input) {
      manifest.reload();
      setStatus({ kind: "failed", message: "We couldn't reach the manifest. Check your connection and try again." });
      return;
    }

    const fingerprint = JSON.stringify(input);
    const current = attempt?.fingerprint === fingerprint ? attempt : { key: crypto.randomUUID(), fingerprint };
    setAttempt(current);
    setNotice(null);
    setStatus({ kind: "sending" });
    sending.current = true;
    const result = await createReservation(input, current.key);
    sending.current = false;

    if (result.ok) {
      form.finish();
      setStatus({ kind: "held", reservation: result.data });
      // A reload now shows the held seat (fetched by reference), not an empty form.
      window.history.replaceState(null, "", `?held=${result.data.reference}`);
      return;
    }

    const { code, message, fields } = result.error;
    switch (code) {
      case "VALIDATION_FAILED": {
        setAttempt(null);
        const errors = fromServerFields(fields ?? {});
        const target = earliestStep(errors);
        if (target) {
          setStatus({ kind: "idle" });
          goTo(target);
          reveal(errors);
        } else {
          setStatus({ kind: "failed", message });
        }
        return;
      }
      case "SOLD_OUT":
      case "DEPARTURE_CLOSED":
      case "INSUFFICIENT_SEATS": {
        setAttempt(null);
        const flight = findDeparture(manifest.departures, input.departureId);
        if (code === "INSUFFICIENT_SEATS") reveal({ departureId: message });
        else markUnavailable(input.departureId, code === "SOLD_OUT" ? "Sold out while you were booking." : message);
        const name = flight?.code ?? "Your flight";
        setNotice(
          code === "SOLD_OUT"
            ? { headline: `${name} sold out while you were booking.` }
            : code === "DEPARTURE_CLOSED"
              ? { headline: `${name} stopped taking reservations while you were booking.` }
              : { headline: `${name} no longer has room for your party.`, detail: message },
        );
        setStatus({ kind: "idle" });
        manifest.reload();
        goTo("date");
        return;
      }
      case "IDEMPOTENCY_KEY_REUSED":
        // Our key met a different body: the next try gets a new one.
        setAttempt(null);
        setStatus({ kind: "failed", message: "Something changed while we were saving. Try again." });
        return;
      default:
        // Offline, rate limited or a server error: keep everything, including the key.
        setStatus({ kind: "failed", message });
    }
  }, [form, manifest]);

  const dismiss = useCallback(() => setStatus({ kind: "idle" }), []);

  return { status, notice, submit, dismiss } as const;
}
