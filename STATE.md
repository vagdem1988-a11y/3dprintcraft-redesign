# 3DPrintCraft: state

Present tense. Rewritten at the end of every session. Settled choices live in `DECISIONS.md`.
Last updated: 9 December 2026.

## Live now

- The real 3dprintcraft.gr is untouched. A preview of V6 is live at https://3dprintcraft-demo.github.io/ (hidden from search, `noindex`), last published 9 Dec from commit ad53fad (social icons beside the trolley on phones). It replaced the agro store demo; organisation `agrostore-demo` is now `3dprintcraft-demo`. To republish: `npm run build`, then `node tools/publish-pages.mjs <clone of 3dprintcraft-demo/3dprintcraft-demo.github.io>`, commit and push there.
- `v6/` holds the V6 "Infinite Workshop" build: a static site with a 3D homepage, shop, 7 product pages, Custom Studio, and B2B pages.
- Last full run: static checks passed; browser tests **117 passed, 0 failed** (`v6/TEST-REPORT.md`).
- The name keychain now has a one-piece, rounded base (the owner's request on 6 Dec), and its ring threads the hole (7 Dec).
- Favicon and header logo: the round badge only, as a 3D coin; the tab icon turns once every 12 s (7 Dec).
- Copy is Greek throughout; hero reads «Οι ιδέες παίρνουν μορφή.» (7 Dec).
- SEO pass done with the seo-audit skill: titles, descriptions, Twitter tags, Service schema (7 Dec).
- Header: «Για ιδιώτες / Για επιχειρήσεις» switch under it; Instagram and TikTok icons beside the e-shop button; «Τα έργα μας» (7 Dec).
- Making section (05): captions under the photos; new printer drawn inside its own window, never cropped (7 Dec).
- Collection (04) scrolls vertically: sticky 3D stage with the NFC stand turning and portfolio photos rising; cards in a column beside it (7 Dec).
- Footer loop: past the consumer footer the business homepage carries on (address `/business/`), and past the business footer the consumer cards carry on (7 Dec).
- Hero keychain reads «3D PRINT / CRAFT»; the audience switch is centred (9 Dec).
- Business homepage: four directions with a pinned index (objects with logo, NFC, websites, car parts); car-part samples from TikTok; short footer after the form, then the consumer side carries on (9 Dec).
- Header: the request list opens from a supermarket-trolley icon with a count badge (9 Dec).
- Car parts (business, 04): one 3D part turning with scroll, chips to switch between three parts, the real print as a corner photo (9 Dec).
- Homepage scene 06 (the loop) removed; scene 05 runs into the footer (9 Dec).
- Websites (business, 03): pieces of this site in HTML (Google result, product card, phone) instead of a screenshot (9 Dec).
- Preview: `tools/publish-pages.mjs` copies the built site, marked noindex, into the Pages repo for 3dprintcraft-demo.github.io (9 Dec).
- GitHub repo: `vagdem1988-a11y/3dprintcraft-redesign` (already existed, set as `origin`).

## Waiting on the owner

| Item | What to do |
|---|---|
| Tractor shift plate | Say whether the tractor-mounted plate in the TikTok video is the print or the original. If it is the print, the photo replaces the drawing |
| Push to GitHub | Say yes, and the local commits are pushed to `origin/main` |
| AI atmosphere images P1, P3, P4, P5 | Paste the prompts from `v6/README.md` into ChatGPT, save the images as `p1.jpg` … `p5.jpg` in `v6/assets/img/src/ai/`, then run `npm run images` and `npm run build` in `v6/` |
| Real product files | STL/3MF files would replace the procedural previews |
| Phone check | Open the homepage and studio on a real iPhone and Android phone |

## Dated next actions

| When | Action |
|---|---|
| When images arrive | Drop in P1/P3/P4/P5, rebuild, rerun `npm run verify` |
| Before launch | Run the `launch-checklist` skill on `v6/`; pick a host that reads `_headers` |
