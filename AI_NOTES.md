# AI notes

How AI (Claude Code) was used to build the VEYRA ORBITAL launch website. Updated as the work goes on.

## Tools
- Claude Code (Claude Opus 5.5) in the VS Code extension.
- Headless Chrome driven by Playwright, so Claude could screenshot its own work at 1440px and 375px, with and without reduced motion.

## How Claude was used
- Project context, art direction and code standards are in [AGENTS.md](AGENTS.md), so every session starts from the same brief.
- Scaffold: Claude read the Next.js 16 docs bundled in `node_modules/next/dist/docs/` before writing code (as AGENTS.md requires). It then built the token layer, motion hooks, UI primitives and feature chapters, checking each step with `tsc`, `eslint`, a production build and screenshots.

## Key prompts
1. "Add this to AGENTS.md": the project brief, hard rules, art direction and code standards, pasted in full.
2. "Create AI_NOTES.md and commit both."
3. "Scaffold the app based on AGENTS.md guidelines."

## Where it got things wrong and how that was fixed
- **Responsive CTA visibility.** Claude passed `hidden sm:inline-flex` to a component that already sets `inline-flex`; the component's class won, so the header CTA showed on phones. Fixed by wrapping it in a `hidden sm:block` element instead of overriding classes.
- **Display type too big for four columns.** Journey stage titles used the `display-md` size, and "Rendezvous" ran into "Docking" at 1440px. Caught on a screenshot; the titles now use a smaller fluid size.
- **Atmosphere glow too loud.** The first fresnel glow was saturated and broke the "Linear-level restraint" brief. It was toned down to 55% intensity and a thinner shell.
- **Pinned chapter on mobile.** The first `useScrollChapter` pinned on every screen size, but at 375px the four journey stages are taller than the viewport. Pinning now starts at 768px; below that the timeline jumps to its end state.
- **Heading outline.** Claude first added an `sr-only` h2 under the hero h1 to carry `aria-labelledby`. It gave `MaskText` an `id` prop instead, so the h1 labels the section.
- **Misleading test.** The first 375px screenshot came from bare headless Chrome, which has a minimum window width of about 500px, so the page looked clipped. Claude switched to Playwright with a real 375px viewport, which reported 0px horizontal overflow.

## Decisions worth knowing
- **No `new Date()` at render on the server.** With `cacheComponents` on, calling it during prerender fails the build. `useNow` uses `useSyncExternalStore` with a `null` server snapshot, so the clock and countdown render fixed-width placeholders, then tick on the client. The page stays fully static.
- **Reduced motion.** Every GSAP hook runs through `gsap.matchMedia`, Lenis is skipped entirely, the 3D frame loop drops to `demand`, and a CSS reset kills remaining transitions.
- **3D off the critical path.** `PlanetScene` loads via `next/dynamic` (`ssr: false`) inside Suspense, with a CSS glow as the fallback, so the headline stays the LCP element.
- **Masked lines are explicit** (`lines={[...]}`) rather than measured with SplitText, so the server-rendered HTML is stable and nothing reflows on hydration.

## Written by hand
- The project brief, art direction and code standards in AGENTS.md.
