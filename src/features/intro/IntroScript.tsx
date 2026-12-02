import { introScript } from "./config";

/** Decides play or skip before first paint. Rendered once in <head>. */
export function IntroScript() {
  return <script dangerouslySetInnerHTML={{ __html: introScript }} />;
}
