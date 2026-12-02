# AI notes

How AI (Claude Code) was used to build the VEYRA ORBITAL launch website. Updated as the work goes on.

## Tools
- Claude Code (Claude Opus 5.5) in the VS Code extension.
- Headless Chrome driven by Playwright, so Claude could screenshot its own work at 1440px and 375px, with and without reduced motion.

## How Claude was used
- Project context, art direction and code standards are in [AGENTS.md](AGENTS.md), so every session starts from the same brief.
- Scaffold: Claude read the Next.js 16 docs bundled in `node_modules/next/dist/docs/` before writing code (as AGENTS.md requires). It then built the token layer, motion hooks, UI primitives and feature chapters, checking each step with `tsc`, `eslint`, a production build and screenshots.

- Reservations API: Claude designed the schema, the locking Postgres function and the route handlers. It then tested the SQL on a scratch local Postgres: every outcome, plus races (10 parallel bookings for a 4-seat flight gave exactly 4 reservations; 6 parallel requests with the same idempotency key wrote 1 row). It smoke-tested the HTTP layer with curl (CORS preflight, error shape, 503 when secrets are missing).

- Intro loader: Claude built a state machine shared outside React, so the loader and the hero swap over in the same frame. Playwright then checked the swap frame by frame at 375, 1440 and 1920px: the loader's dot and the hero's horizon light share the same centre (to 0.01px), size and shadow.

## Key prompts
1. "Add this to AGENTS.md": the project brief, hard rules, art direction and code standards, pasted in full.
2. "Create AI_NOTES.md and commit both."
3. "Scaffold the app based on AGENTS.md guidelines."
4. "Build apps/api (Next.js API routes + Supabase)": models, endpoints, `SELECT … FOR UPDATE`, one error shape, CORS, rate limiting, idempotency key, seed data, env file.
5. "Test the Supabase connection, if positive seed the db: 3 tiers, 6 cabins and 12 departures across 2031–2032, with 2 sold out."
6. "Build the intro loader": edge-aligned wordmark, line growing with real loading, T-minus/ALT readout, words collapsing into an orange launch point that becomes the hero's horizon light; 1.8s min, 4.5s max, once per session, 300ms fade for reduced motion.

## Where it got things wrong and how that was fixed
- **Responsive CTA visibility.** Claude passed `hidden sm:inline-flex` to a component that already sets `inline-flex`; the component's class won, so the header CTA showed on phones. Fixed by wrapping it in a `hidden sm:block` element instead of overriding classes.
- **Display type too big for four columns.** Journey stage titles used the `display-md` size, and "Rendezvous" ran into "Docking" at 1440px. Caught on a screenshot; the titles now use a smaller fluid size.
- **Atmosphere glow too loud.** The first fresnel glow was saturated and broke the "Linear-level restraint" brief. It was toned down to 55% intensity and a thinner shell.
- **Pinned chapter on mobile.** The first `useScrollChapter` pinned on every screen size, but at 375px the four journey stages are taller than the viewport. Pinning now starts at 768px; below that the timeline jumps to its end state.
- **Heading outline.** Claude first added an `sr-only` h2 under the hero h1 to carry `aria-labelledby`. It gave `MaskText` an `id` prop instead, so the h1 labels the section.
- **Misleading test.** The first 375px screenshot came from bare headless Chrome, which has a minimum window width of about 500px, so the page looked clipped. Claude switched to Playwright with a real 375px viewport, which reported 0px horizontal overflow.

- **Monorepo nobody asked for.** Prompt 4 said "apps/api", and Claude started turning the repo into npm workspaces (`apps/api`, `packages/shared`). Rejected: this is one app. The API became route handlers under `src/app/api`, and the shared schemas became `src/contracts`.
- **Swallowed prerender signal.** The `route()` error wrapper caught the error `connection()` throws to stop prerendering, so the build logged failures and the wrapper would have turned it into a 500. Fixed with `unstable_rethrow` before any other handling.
- **Connecting Supabase.** The dashboard's Next.js guide only gives browser values, so the secret key slot first held a URL, then the publishable key, and the secret was briefly pasted into the tracked `.env.example`. Claude checked every value masked, restored `.env.example` before it could be committed, and refused to migrate when `DATABASE_URL` pointed at a different project ref than `SUPABASE_URL`. The migration and seed then ran over the session pooler in one `psql` transaction and were verified through `/api/*`.
- **Lost error class across `use cache`.** A missing secret inside a cached query reached the wrapper as a plain error (500, not 503), because errors are serialised across the cache boundary. Config is now checked before entering the cache.

- **Fail-safe that wasn't.** The first intro capped only the loading phase at 4.5s, counted from hydration, so with the 1.3s exit the hand-off came at 5.3s at 1920px. A Playwright probe caught it. Time now counts from navigation start, and loading is forced to finish so the hand-off itself lands by 4.5s.
- **React Compiler lint.** Mutating a memoised shader uniform in `useFrame` failed `react-hooks/immutability`; the uniform is now updated through the mesh ref.

## Decisions worth knowing
- **Intro decided before first paint.** An inline `<head>` script (per the Next 16 "preventing flash" guide) sets `data-intro` to play/skip from sessionStorage, so returning visitors never see the loader flash. CSS alone shows the loader. If the app never takes over, the script releases the page after 7s.
- **Loader progress is real but paced.** Shown progress = min(settled assets / registered assets, elapsed / 1.8s). The assets are fonts, the 3D chunk, and the scene's first compiled frame, which also covers any texture loaded through `useLoader`.
- **Booking logic in Postgres.** supabase-js talks to PostgREST, one request per call, so a transaction can't span calls. `create_reservation` does lock → idempotency check → seat count → price → insert in one transaction, and returns an outcome the API maps to 201/409/422.
- **Idempotency checked under the lock.** Two concurrent retries queue on the departure row; the second then sees the first's reservation. The unique constraint catches the one remaining race: the same key sent for two different departures at once.
- **Lookups are public, so the view is not.** A reference is the only credential for `GET /reservations/:reference`, so it returns no phone, date of birth, nationality or requests, masks the email and has its own rate limit.
- **No `new Date()` at render on the server.** With `cacheComponents` on, calling it during prerender fails the build. `useNow` uses `useSyncExternalStore` with a `null` server snapshot, so the clock and countdown render fixed-width placeholders, then tick on the client. The page stays fully static.
- **Reduced motion.** Every GSAP hook runs through `gsap.matchMedia`, Lenis is skipped entirely, the 3D frame loop drops to `demand`, and a CSS reset kills remaining transitions.
- **3D off the critical path.** `PlanetScene` loads via `next/dynamic` (`ssr: false`) inside Suspense, with a CSS glow as the fallback, so the headline stays the LCP element.
- **Masked lines are explicit** (`lines={[...]}`) rather than measured with SplitText, so the server-rendered HTML is stable and nothing reflows on hydration.

## Written by hand
- The project brief, art direction and code standards in AGENTS.md.
