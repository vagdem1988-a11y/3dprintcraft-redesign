# 3DPrintCraft V6: the infinite workshop

V6 is a static, multi-page concept site for 3DPrintCraft, a 3D printing studio in Patras. Visitors scroll
through a 3D workshop, browse the shop, design a name piece in the Custom Studio, and send a request for
a quote. Businesses get their own section. There are no prices, no checkout and no payments: every
order starts as a quote request.

> **Status:** concept / pre-launch. The forms do not send anything yet (each one says so on screen).
> Read [TEST-REPORT.md](TEST-REPORT.md) for what was verified and what was not.

## Run it locally

You need Node.js 20 or later.

1. Open PowerShell in this folder:

   ```powershell
   cd C:\Users\vagde\Desktop\Webdesign\3DPrintCraft\v6
   ```

2. Install the tools (one time, about 2 minutes):

   ```powershell
   npm install
   ```

3. Start the local server:

   ```powershell
   npm run serve
   ```

4. Open <http://localhost:4340> in your browser.

The pages are plain HTML files that are already built, so you can also double-click `index.html`.
The 3D parts need the local server, because browsers block font files loaded from `file://`.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds the site after you change `src/`, `data/products.json` or a page. Stamps the shared header and footer into every page, generates the 9 product pages, bundles the JavaScript, writes `sitemap.xml` |
| `npm run check` | Static checks without a browser: valid HTML, every link and image resolves, SEO tags, JSON-LD, no prices, sitemap |
| `npm test` | Real-browser tests in Chromium and WebKit (the Safari engine), at desktop and phone sizes, and saves the screenshots to `screenshots/` |
| `npm run verify` | Build, check and test in one go. Run this before you commit |
| `npm run images` | Converts photos in `assets/img/src/` into WebP files at 640, 1200 and 1800 px |
| `npm run renders` | Renders a still image of each 3D model into `assets/img/renders/` and the share image `og-default.jpg` |
| `npm run fonts` | Rebuilds the 3D letter fonts in `assets/fonts/typeface/` |
| `npm run zip` | Packs the deliverable ZIP into `dist/` |

**Edit pages between markers carefully.** Anything between `<!-- @header … -->` and `<!-- /@header -->`
(and the other `@` markers) is rewritten on every build. Change the shared parts in `tools/build.mjs`.

## Add your ChatGPT images (P1–P5)

The prompts are in `../docs/v6-research/IMAGE-SOURCES.md`. Each finished image already has a slot:

| File | Where it appears | Until it exists |
|---|---|---|
| `p1-workshop.png` | 3D printing page, top | Pexels photo (Caleb Oquendo) |
| `p3-filament.png` | Homepage, materials strip | Nothing is shown |
| `p4-handoff.png` | Homepage, closing scene | Nothing is shown |
| `p5-nozzle.png` | Homepage, making grid | Pexels photo (Matheus Bertelli) |

P2 (layer macro) has no slot on purpose: a real photo of your own prints already covers that spot, and a
real photo beats an AI one.

1. Save the images in `assets\img\src\ai\` with exactly those names.
2. Convert them and rebuild:

   ```powershell
   npm run images
   ```

   ```powershell
   npm run build
   ```

Every AI image gets the caption «Εικόνα ατμόσφαιρας, δημιουργημένη με AI» automatically.

## What is real and what is a preview

- **Photos** of products are real photos of 3DPrintCraft's own prints. The few Pexels photos are
  atmosphere only and are credited where they appear.
- **3D models** are written in code (procedural geometry), not CAD files, and not scans of the real
  products. Every viewer is labelled «3D προεπισκόπηση · όχι CAD». The letters are real extruded
  glyphs from the actual fonts, so the name you type is the name you see.
- **Measurements** shown in the Custom Studio come from the model (1 unit = 25 mm). They are
  estimates for the quote, not production dimensions.
- Products with no photo yet (orbit desk sign, architectural arch, lithophane lamp) use a rendered
  image of their 3D model on the shop card, and the card says so.
- No prices, reviews, ratings, stock levels or delivery promises are shown, because none were supplied.

## Folder map

```
v6/
  index.html, shop.html, customizer.html, contact.html, community.html, 404.html
  services/3d-printing.html
  products/*.html            generated from data/products.json, do not edit by hand
  business/                  B2B section, separate header, footer and navigation
  assets/css/v6.css          all styles
  assets/js/boot.js          sets .js/.webgl on <html> before first paint
  assets/js/app/             bundled JavaScript (generated)
  assets/img/photos/         WebP photos (generated from assets/img/src/)
  assets/img/renders/        model stills (generated)
  assets/fonts/              self-hosted web fonts and 3D typeface files
  data/products.json         the catalogue: products, colours, categories
  src/js/                    JavaScript source (edit here, then npm run build)
  tools/                     build, check, test, render, zip scripts
  _headers                   security and cache headers for Cloudflare Pages / Netlify
```

## Deploying

Upload the whole `v6` folder **without** `node_modules`, `src`, `tools`, `test-results`, `docs`,
`screenshots` and `assets/img/src`. None of them are needed to serve the site. The ZIP from `npm run zip`
is the full project for handover (it can be rebuilt), minus `node_modules` and the original photos.
`_headers` works on Cloudflare Pages and Netlify as is. Before going live:

1. Connect the forms to a form service or email. Until then they only show a demo confirmation.
2. Check the canonical domain. Pages declare `https://3dprintcraft.gr`.
3. Run the launch checklist in `C:\Users\vagde\Desktop\Webdesign\_shared\checklist\`.

More detail: [ARCHITECTURE.md](ARCHITECTURE.md) explains how the pieces fit together.
