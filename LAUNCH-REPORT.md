# Launch report — 3DPrintCraft redesign — 2026-08-31

Modules run: 00 core, 10 design, 70 client handoff (friend as client), 80 pre-swap survey
Result: **NOT READY — 2 blockers open** (1 needs the friend, 1 is a small CSS fix)
Graded: `redesign/` as the candidate to replace the live 3dprintcraft.gr. The live site was only read.

This is the strongest technical result a site has scored here: performance 99, LCP 1.8 s, CLS 0, a real Cloudflare Pages `_headers` file with a strict CSP and HSTS, per-page titles/descriptions/canonicals, 100% alt coverage, h264 videos with `muted` and `playsInline` set as JS properties, and reduced-motion handling across the portfolio, hero, filaments, and contact styles. No cookies, no trackers — no banner needed.

## Open blockers

1. **Business identity is missing** (00.A) — the site shows only an email and Instagram. Greek law (ΠΔ 131/2003 άρθρο 4, ν. 4919/2022) requires the legal name, address, ΑΦΜ, and — if ΓΕΜΗ-registered — the ΓΕΜΗ number on a commercial site. Ask the friend for the values and add a footer/legal line. The live site has the same gap, so the swap does not make it worse — but the checklist grades the candidate, and the fix costs one footer edit.
2. **Footer heading contrast 4.48:1** (10.B) — `footer h3` misses the 4.5:1 line by a hair; one shade darker passes. The giant watermark word is `aria-hidden` decorative text — Lighthouse still lists it; recorded here as a documented exception, no change needed.

## Questions for the friend (open)

- The **Shop** chip in the navigation is not a link. If the shop is not close, drop the chip — navigation that goes nowhere reads as broken. If a shop is coming, that is module 20 + 21 territory later.
- A one-paragraph privacy note is worth adding even with zero cookies (Cloudflare serves the site and keeps standard logs) — [SHOULD], not a blocker.
- Written approval of the redesign before the swap (70.C).

## Pre-swap survey (module 80) — confirm with the friend

The redesign replaces a live site. Rows below are the automations and host-side state the files cannot show; every "unknown" needs an answer before DNS or Pages changes.

| Integration | What it does | Load-bearing? | How you know it broke | Verified after swap |
|---|---|---|---|---|
| Cloudflare Pages project | Serves the live site | yes | site down | pending |
| Cloudflare-managed robots block | The live robots.txt AI-crawler rules came from a Cloudflare setting | unknown | robots.txt changes after swap | pending |
| Host-side redirects | `redesign/` has no `_redirects` file; any redirects live in Cloudflare config | unknown | old URLs 404 | pending |
| DNS / domain | Points 3dprintcraft.gr at Pages | yes | site unreachable | pending |
| Google Search Console | Unknown whether the friend has it | unknown | can't tell if indexing breaks | pending |
| Instagram/Viber links from the site | Outbound only — nothing automated found | no | — | n/a |

No forms, no analytics, no auto-posting were found on the live mirror — the breakage surface is unusually small. The swap plan stays: keep the same URLs (page parity is already exact), swap Pages deployment, re-check robots.txt and the six rows the same day.

## Needs the device (open, not failing)

Per the workspace rule, motion is unverified until a real phone confirms: hero video autoplays muted, portfolio cards cycle on the 2.6 s timer only while on screen, the fullscreen gallery swipes without the browser stealing the gesture, and reduced-motion mode shows final states. The README documents all four as built and the code carries the right properties — the phone has the last word.

## What passed (evidence on file)

| Area | Evidence |
|---|---|
| Performance | Lighthouse mobile: 99 perf, LCP 1.8 s, CLS 0, TBT 0 ms |
| Accessibility | 95; only the two contrast notes above |
| Headers | CSP (no unsafe script), HSTS preload, XFO, nosniff, COOP/CORP, Permissions-Policy |
| SEO | Unique titles/descriptions/canonicals on all 4 pages; sitemap matches; robots rewritten with the live AI-blocks preserved; `max-image-preview:large` present |
| Media | All three videos h264 (`avc1`) — the HEVC trap avoided; WebP pipeline (3,258 KB → 719 KB) |
| Caching | Assets immutable with `?v=N` versioning; HTML never cached |
| Content | No placeholders; `lang="el"`; one H1 per page; 29 portfolio links all with alt'd images |

## Fix order proposed

1. Footer h3 one shade darker (mechanical).
2. Friend supplies identity details → footer legal line.
3. Friend answers the survey unknowns + Shop chip decision + written approval.
4. Device pass on the four motion behaviors.
5. Swap, then same-day: robots.txt check, survey column filled, module 60 (Search Console, Business Profile).
