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
- Hero and planet sequence: Claude replaced the dark placeholder sphere with a textured Earth (custom day/night/cloud shader, Fresnel atmosphere), a starfield, the dotted orbit with the station, and a pinned, scrubbed scroll timeline. It checked the result with Playwright at 375, 768, 1440 and 1920px, at six scroll positions, with and without reduced motion, and measured the intro hand-off (the light starts at y=450 of 900 and lands on the limb at 765).
- Journey chapter: Claude found four public-domain NASA photographs through the images.nasa.gov API, looked at the candidates, and dropped one with a visible agency logo. It baked them to greyscale with `sips`, then built the pinned scene: a procedural sphere shader with four looks, five rings of text, the DOM copy and HUD, and one GSAP timeline. It checked the scene with Playwright at 375, 1440 and 1920px across every chapter and hand-over, and with reduced motion.

## Key prompts
1. "Add this to AGENTS.md": the project brief, hard rules, art direction and code standards, pasted in full.
2. "Create AI_NOTES.md and commit both."
3. "Scaffold the app based on AGENTS.md guidelines."
4. "Build apps/api (Next.js API routes + Supabase)": models, endpoints, `SELECT … FOR UPDATE`, one error shape, CORS, rate limiting, idempotency key, seed data, env file.
5. "Test the Supabase connection, if positive seed the db: 3 tiers, 6 cabins and 12 departures across 2031–2032, with 2 sold out."
6. "Build the intro loader": edge-aligned wordmark, line growing with real loading, T-minus/ALT readout, words collapsing into an orange launch point that becomes the hero's horizon light; 1.8s min, 4.5s max, once per session, 300ms fade for reduced motion.
7. "Build the hero and planet sequence": sparse R3F starfield with drift and parallax, the top ~15% arc of a photoreal Earth (day, night, clouds, Fresnel rim, city lights), a dotted orbit with a moving station, a masked headline with mono label and CTAs, a header with "UTC 19:45 · T-1,486 DAYS". On scroll (pinned, scrub 1): the headline blurs out, Earth rises to fill the screen, then a 30%→100% word reveal and an italic caption. Lighter on mobile; a still frame for reduced motion.
8. "Build the journey: LAUNCH → ORBIT → STATION → RETURN (reference: Stripe Press scroll story)": one pinned scene, a sphere whose material morphs per chapter (molten cracks, blue Earth, brushed metal with light panels, iridescent plasma), 4–5 rotating rings of "LAUNCH // ORBIT // STATION // RETURN //" that tilt from flat to facing the camera, a black-and-white photo per chapter crossfading with a slow zoom, an italic serif title and short quote inside the sphere, a progress bar, a "01 / 04" index and animated telemetry. R3F plus GSAP timelines scrubbed by scroll.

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
- **React Compiler lint.** Mutating a memoised shader uniform in `useFrame` failed `react-hooks/immutability`; the uniform is now updated through the mesh ref.- **Dark seam around the atmosphere.** The glow shell uses additive blending, which adds alpha as well as colour. On a transparent canvas the shell's pixels turned opaque and nearly black, a shade darker than the page, leaving a dark line outside the rim. It was found by cropping a screenshot. The canvas is now opaque and cleared to `--color-bg`.
- **Rim far too thick.** The first atmosphere was a wide, saturated band, not the thin rim the brief asked for. The shell went from 2.5% to 2% of the radius, the glow now falls off faster from the limb, and the surface haze was cut back.
- **No sunrise.** The first sun path ended behind the planet's visible face, so the "Sixteen sunrises" frame was still all night. The sun now swings round until the terminator crosses the screen.
- **Stale stylesheet, not a bad token.** The new `text-display-hero` size didn't show in the running dev server. Instead of guessing, Claude compiled `globals.css` directly with `@tailwindcss/node`, which produced the utility, so the dev server's CSS cache was stale. Screenshots then came from a production build.
- **Rings drawn only in part.** The first rings showed one copy of the phrase and then nothing. The CanvasTexture was left at the default clamp wrapping, so every UV past 1 sampled the empty edge. Set to `RepeatWrapping`.
- **Rings invisible at rest.** The "lying flat" pose was seen from 13° above, which squashed the glyphs to a fifth of their height. Raised to about 25°.
- **Three chapters with grey titles.** Each chapter had its own dark scrim at the copy's z-index, so the scrims of the stacked chapters darkened every title but the last one in the DOM. Found by walking the computed styles with Playwright (opacity and colour were all correct). It is now one shared scrim between the canvas and the copy.
- **`fromTo` stamping the wrong start.** Several `fromTo` tweens on the same value (the sphere's chapter, the index odometer) would each have written their start value when the timeline was built, so the scene would have opened on chapter 2. Caught on review before running; repeated values now use `to`.
- **Tailwind `scale-x-0` vs GSAP.** Tailwind 4 sets the CSS `scale` property, which multiplies with the `transform` GSAP writes, so the progress bar could never grow. It starts from an inline `transform` instead.
- **Station sphere like a disco ball.** Too many lit panels, crowding at the poles where the grid pinches. Fewer panels now light up, they are dimmer, and none sit near the poles. The return plasma was also pulled toward grey so it doesn't break the restraint of the palette.

## Decisions worth knowing
- **Intro decided before first paint.** An inline `<head>` script (per the Next 16 "preventing flash" guide) sets `data-intro` to play/skip from sessionStorage, so returning visitors never see the loader flash. CSS alone shows the loader. If the app never takes over, the script releases the page after 7s.
- **Loader progress is real but paced.** Shown progress = min(settled assets / registered assets, elapsed / 1.8s). The assets are fonts, the 3D chunk, and the scene's first compiled frame, which also covers any texture loaded through `useLoader`.
- **Booking logic in Postgres.** supabase-js talks to PostgREST, one request per call, so a transaction can't span calls. `create_reservation` does lock → idempotency check → seat count → price → insert in one transaction, and returns an outcome the API maps to 201/409/422.
- **Idempotency checked under the lock.** Two concurrent retries queue on the departure row; the second then sees the first's reservation. The unique constraint catches the one remaining race: the same key sent for two different departures at once.
- **Lookups are public, so the view is not.** A reference is the only credential for `GET /reservations/:reference`, so it returns no phone, date of birth, nationality or requests, masks the email and has its own rate limit.
- **No `new Date()` at render on the server.** With `cacheComponents` on, calling it during prerender fails the build. `useNow` uses `useSyncExternalStore` with a `null` server snapshot, so the clock and countdown render fixed-width placeholders, then tick on the client. The page stays fully static.
- **Reduced motion.** Every GSAP hook runs through `gsap.matchMedia`, Lenis is skipped entirely, the 3D frame loop drops to `demand`, and a CSS reset kills remaining transitions.
- **3D off the critical path.** `PlanetScene` loads via `next/dynamic` (`ssr: false`) inside Suspense, with a CSS glow as the fallback, so the headline stays the LCP element.
- **Camera solved, not tuned.** Seen from distance d, a unit sphere's limb is asin(1/d) above the line to its centre. The camera is pitched from that every frame, so the limb lands exactly at 85% of the viewport height, the same line the DOM horizon light uses (`LIMB_TOP`), at any aspect ratio. The planet's apparent size follows the viewport's width, so the arc always spans edge to edge.
- **The launch point lands on the horizon.** The intro leaves its dot at the centre. The hero's light starts there (pixel for pixel), then glides down onto the limb as Earth rises to meet it, and becomes the sunrise glint on the rim.
- **Textures as imports, not /public.** `public/` is served with `max-age=0`; imported images get hashed URLs that are cached for good. Desktop gets 4K day and night maps plus 2K clouds (~2.3 MB); phones get 1K maps (~325 KB), a 72-segment sphere and a third of the stars. A 4K cloud map would add 1.7 MB, so the clouds stay at 2K.
- **One timeline drives DOM and WebGL.** The pinned GSAP timeline tweens a `progress` ref the scene reads every frame, next to the DOM tweens, so text and planet can never drift apart. The canvas stops rendering once it scrolls out of view.
- **Reduced motion is a layout, not a jump cut.** The hero doesn't pin. The statement sits in normal flow under a still first frame (`motion-safe:absolute` only stacks it over the planet when motion is allowed).
- **Header per the brief.** Logo left, nav centred, telemetry right; the header CTA was dropped, since the hero now carries "Reserve a seat".
- **Masked lines are explicit** (`lines={[...]}`) rather than measured with SplitText, so the server-rendered HTML is stable and nothing reflows on hydration.
- **Rings are flat annuli, not cylinders.** Text on a cylinder's wall vanishes edge-on when the rings turn to face the camera. A flat ring with UVs that run around it reads both lying flat and face-on. Each ring repeats the phrase a whole number of times, so glyphs keep their proportions and the seam is invisible.
- **Four looks, no textures.** The sphere is procedural (simplex fbm). Only two looks are evaluated per pixel, and only during a hand-over, where the next look burns through along a noise front with a thin re-entry-orange edge. Phones get 3 octaves instead of 5.
- **The sphere and the copy share one size.** `min(64vw, 46svh)` is the sphere's on-screen diameter. The camera distance is solved from it every frame (d = 1 / sin(atan(k))), and the title and quote are sized in fractions of the same CSS variable, so the copy always fits inside the sphere. The constant lives in a module free of three.js, so the page never pulls in the 3D chunk.
- **Photographs in the DOM, not in WebGL.** next/image serves them as AVIF/WebP at the right width with a blur placeholder. GSAP crossfades and zooms them, and the transparent canvas sits on top.
- **Telemetry is a pure function of the playhead.** `telemetryAt(t)` interpolates a mission profile keyed to the timeline. The readout is written to the DOM only when a formatted value changes. Each chapter also carries its figures as text (visually hidden with motion, shown with reduced motion), so the animated readout can be `aria-hidden`.
- **three.js for the journey loads late.** It mounts when the chapter is within 1.5 screens, renders only while on screen, and isn't mounted at all with reduced motion.

## Written by hand
- The project brief, art direction and code standards in AGENTS.md.
