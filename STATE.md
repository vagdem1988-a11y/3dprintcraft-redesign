# 3DPrintCraft: state

Present tense. Rewritten at the end of every session. Settled choices live in `DECISIONS.md`.
Last updated: 6 December 2026.

## Live now

- The live site is untouched. Nothing in this repo is deployed.
- `v6/` holds the V6 "Infinite Workshop" build: a static site with a 3D homepage, shop, 7 product pages, Custom Studio, and B2B pages.
- Last full run: static checks passed; browser tests **116 passed, 0 failed** (`v6/TEST-REPORT.md`).
- The name keychain now has a one-piece, rounded base (the owner's request on 6 Dec).
- GitHub repo: `vagdem1988-a11y/3dprintcraft-redesign` (already existed, set as `origin`).

## Waiting on the owner

| Item | What to do |
|---|---|
| Push to GitHub | Say yes, and the local commits are pushed to `origin/main` |
| AI atmosphere images P1, P3, P4, P5 | Paste the prompts from `v6/README.md` into ChatGPT, save the images as `p1.jpg` … `p5.jpg` in `v6/assets/img/src/ai/`, then run `npm run images` and `npm run build` in `v6/` |
| Real product files | STL/3MF files would replace the procedural previews |
| Phone check | Open the homepage and studio on a real iPhone and Android phone |

## Dated next actions

| When | Action |
|---|---|
| When images arrive | Drop in P1/P3/P4/P5, rebuild, rerun `npm run verify` |
| Before launch | Run the `launch-checklist` skill on `v6/`; pick a host that reads `_headers` |
