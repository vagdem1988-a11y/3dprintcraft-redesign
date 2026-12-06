# V6 architecture

This document explains how V6 is put together and why: for whoever maintains it next, including a
future Claude session. For running and editing the site, read [README.md](README.md) first.

## The short version

- **Static HTML, built in place.** Every page is a real `.html` file that works without a server-side
  runtime. A build script (`tools/build.mjs`) stamps shared parts into the pages and generates the
  product pages from one data file. Hosting it costs nothing and has no attack surface beyond static files.
- **3D is progressive.** Text, photos, links and forms work first. Three.js arrives later, only on pages
  that draw 3D, and only after the page has loaded. Without WebGL every 3D spot has a fallback.
- **One data file.** `data/products.json` drives the shop grid, the product pages, the homepage rail,
  the colour swatches, the 3D models' default options and the Product schema.

## Why not Next.js or Astro

The workspace default is Next.js or Astro. V6 stays plain HTML because V5 already was, the brief asked to
transform V5 rather than rewrite it, and the site has no server needs (no login, no cart, no database).
A ~400-line build script gives the two things a framework would: shared partials and generated pages.
If V6 later needs real checkout or accounts, moving to Astro is straightforward, because pages are
already split into partials and data.

## Page loading order

```
HTML + v6.css (render-blocking, ~1 file each)
 └─ boot.js (tiny, synchronous): adds .js, tests WebGL once, adds .webgl  → layout settles before paint
 └─ app/site.js (module, deferred): menu, scroll progress, reveals, request list, filters, forms
     home.js       → waits for the load event + idle time → import('world')   (Three.js + GSAP)
     product.js    → IntersectionObserver near the viewer → import('viewer')   (Three.js)
     customizer.js → mounts the viewer straight away (the 3D is the point of that page)
```

`boot.js` decides `.webgl` before the first paint so the CSS can reserve 3D space without a layout jump.
If the 3D later fails anyway (driver crash, out of memory), `fail()` sets `.no-world` and the photo
fallbacks show.

esbuild splits shared code into hashed chunks (`assets/js/app/chunks/`). Three.js and GSAP sit in one
~600 KB chunk (about 150 KB with Brotli), which no page downloads before its load event. The test suite
asserts that.

## The homepage world (`src/js/home/world.js`)

One fixed, full-screen canvas sits behind the HTML (`.world`, `z-index: 0`). The page scrolls normally
over it. There is no scroll-jacking and no smooth-scroll library.

- **ScrollTriggers only measure.** Each scene has GSAP ScrollTriggers that write a progress number into
  `p.*` (0 to 1). They never animate the 3D directly.
- **Key poses are mixed in order.** A pose is a flat object of numbers (camera, look-at, hero position,
  explode amount, print height, background darkness…). Each frame mixes them in scroll order:
  `HERO → layersPose(L) → CUSTOM → universePose(u) → MAKING → HERO`. The last target is the first pose,
  so the end of the page looks like the start: that is the "infinite" loop. It is a visual loop only:
  the page has a real end, the footer, and the loop link goes to `#top` like any anchor.
- **Easing toward the target.** The 3D eases toward the mixed pose (`1 - 0.0008^dt`), so it settles a
  beat after the scroll without overshooting. Scroll position itself always stays 1:1.
- **Print reveal.** A clipping plane in the keychain's local space rises through its thickness. Note for
  maintainers: `Material.clone()` deep-copies clipping planes, so `ownFilament()` re-points the clone
  at the live plane array, or the reveal freezes (a bug found in testing).
- **Framing.** `camera.setViewOffset` slides the picture beside the copy on desktop. On phones the
  objects sit in a 46svh band above the copy.
- **Lazy sub-scenes.** The product universe and the printer build only when the visitor gets close.

Reduced motion: progress snaps to 0 or 1, tall scenes become normal height, nothing auto-rotates.

## 3D library (`src/js/three/`)

| File | Role |
|---|---|
| `core.js` | Quality tier (high/mid/low from cores, memory, pointer, data saver), renderer setup, studio lighting, shadow catcher, `RenderLoop` (pauses off-screen and in hidden tabs, lowers pixel ratio when frames slow down) |
| `materials.js` | Filament colours from `products.json`, a generated layer-line bump texture, shared vs. owned materials |
| `text.js` | Loads typeface JSON, centres glyph shapes, extrudes letters, grows a "contour base" around them |
| `models.js` | The 8 model factories (keychain, crest, desk sign, arch, coaster, pendant, lithophane, NFC stand). Each returns its group, explodable parts, colour roles and size in mm |
| `viewer.js` | `ProductViewer` for product pages, the studio and the NFC page: drag, keys, zoom, explode, reset |

**Scale:** 1 unit = 25 mm. Sizes are estimates shown as "≈".

**Letters are real glyphs.** `tools/make-typefaces.mjs` converts OFL fonts (Inter Tight 800, Comfortaa 700,
Literata 700) into Three.js typeface JSON with opentype.js. It covers Latin, Greek with tonos, and
digits, 147 glyphs each. A character the font lacks is reported to the visitor, never silently dropped.

**Placeholder vs. verified geometry.** All eight models are procedural approximations: shapes, proportions
and colours match the real products, and nothing is measured from a real part. They are labelled
«3D προεπισκόπηση · όχι CAD» wherever they appear. Verified geometry would mean importing the studio's
actual STL/3MF files (Three.js `STLLoader`/`3MFLoader`). That is the upgrade path once the files are supplied.

**img2threejs.** The brief pointed at github.com/img2threejs/img2threejs. Its SKILL.md and README were
read: it is an agent skill (Apache-2.0) that turns one reference image into a procedural Three.js
factory through gated passes (blockout → structure → form → material…), with a screenshot compared
against the reference after each pass. V6's models follow the same idea (procedural factories returning
a `THREE.Group`, checked by eye against real product photos), but **img2threejs itself was not run**. It
needs its Python tooling and one clean reference image per object, and V6 models parametric objects
(any name, any font) rather than one fixed object per image.

## Custom Studio (`src/js/entries/customizer.js`)

The state is a flat object (template, text, subline, font, size, three colours). It is read from and
written to the URL, so a design can be shared or bookmarked, and the same URL always rebuilds the same
model (the tests check this). Text rebuilds are debounced by 220 ms, and a race token discards stale
builds. "Request a quote" opens a native `<dialog>`. Sending stays disabled until the visitor confirms
the preview is indicative. The design is stored in `sessionStorage` and summarised on the contact
page. No STL or 3MF file is generated, and the page says so.

## Shop and request list

There is no cart, because there are no prices. "Πρόσθεσε στη λίστα" stores lines in `localStorage`
(`3dpc-v6-request-list`). The drawer is a modal dialog with a focus trap and `inert`, and sending
goes to `contact.html?from=list`, which lists the items above the form. Shop filters use
`?category=` so a filtered view can be shared.

## B2C and B2B

Consumer pages use the consumer header (shop, studio, request list). `business/` uses its own graphite
header, navigation and footer, with no request list. Each side links to the other once, in the
footer and in the closing cards.

## SEO

Every page has a unique title and description, a canonical URL on `https://3dprintcraft.gr`, Open Graph
and Twitter tags with an image that exists, and `lang="el"`. Product pages carry Product and
BreadcrumbList JSON-LD **without offers, prices or ratings**, since none exist. `sitemap.xml` and
`robots.txt` are generated or checked by the build. The 404 page is `noindex` and uses absolute links.

## Security

- No third-party requests at all: fonts, Three.js and GSAP are self-hosted or bundled.
- `_headers` sets a strict Content-Security-Policy (`script-src 'self'`, no inline scripts),
  HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy.
- Every redirect-like value (`data-root`) goes through `siteUrl()`, which refuses any URL whose origin
  is not the page's own. This closes the open-redirect pattern found in V5.
- User text (names, list items) is inserted with DOM methods (`textContent`), never `innerHTML`.
- Forms send nothing, so no personal data is collected or stored on a server.

## Decisions taken during the build

| Decision | Rejected alternative | Why |
|---|---|---|
| Native scroll, no Lenis | Lenis smooth scroll | Native scroll keeps keyboard, history, find-in-page, deep links and touch behaviour intact, which the brief insists on. Easing the 3D gives the smoothness instead |
| One fixed canvas on the homepage | One canvas per scene | One WebGL context, one render loop, no context-limit crashes on phones |
| Request list instead of a cart | Cart with "price on request" | A cart without prices reads as broken. A list for a quote matches how the studio actually sells |
| Hand-built mockups skipped, built straight away | Mockups first (workspace rule) | The brief said "do not stop at planning". This reverses the workspace rule for this build only |
| Figma not used | Figma MCP | The Figma connector needs `/mcp` authorization, which was not given in this session |
