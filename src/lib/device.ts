/** Phones and small tablets: the 3D scenes drop to their lighter tier. */
const LITE = "(max-width: 47.99rem), (pointer: coarse) and (max-width: 63.99rem)";

/** Browser only: call it when a scene mounts, never during render on the server. */
export function isLiteDevice(): boolean {
  return window.matchMedia(LITE).matches;
}
