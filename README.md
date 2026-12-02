# VEYRA ORBITAL

Launch website for VEYRA ORBITAL, a fictional company selling week-long stays on a private station in low Earth orbit. First flights 2031.

## Stack
- Next.js 16 (App Router, Cache Components, Turbopack), React 19, strict TypeScript
- Tailwind CSS 4: all design tokens live in [src/app/globals.css](src/app/globals.css)
- GSAP + ScrollTrigger for motion, Lenis for smooth scroll
- three.js + React Three Fiber for the hero planet, lazy-loaded

## Getting started

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm run build
```

## Structure

```
src/
  app/                 Root layout, page, global tokens
  features/            One folder per chapter of the page
    header/            Nav, live UTC clock, T-minus counter
    hero/              Masked headline, lazy 3D planet
    journey/           Pinned, scroll-scrubbed launch timeline
    station/           Word-by-word reveal, pull quote, specs
    booking/           Reservation chapter
    footer/
  components/
    ui/                Primitives: CtaLink, Label, Rule, MaskText, RevealWords, BackgroundWord
    SmoothScroll.tsx   Lenis, synced to the GSAP ticker
  hooks/               useMaskReveal, useWordReveal, useScrollChapter, useNow, usePrefersReducedMotion
  lib/                 GSAP setup, fonts, site constants, time formatting
```

## Conventions
- Animations live in hooks, never inline in components. Every hook goes through `gsap.matchMedia`, so `prefers-reduced-motion: reduce` gets the final state with no motion.
- Colour, type and easing come only from theme tokens (`bg-surface`, `text-fg-muted`, `font-serif`, `label-mono`, `ease-out-expo`). Tailwind's default palette is switched off.
- Accent orange is for CTAs, markers and live states only.

See [AGENTS.md](AGENTS.md) for the full brief and [AI_NOTES.md](AI_NOTES.md) for how AI was used.
