"use client";

import { resetConsent } from "./consent";

/** Reopens the consent banner. */
export function ConsentLink({ className }: { readonly className?: string }) {
  return (
    <button type="button" onClick={resetConsent} className={className}>
      Cookie preferences
    </button>
  );
}
