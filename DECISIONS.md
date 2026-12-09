# 3DPrintCraft: decisions

Settled choices, with what was rejected and why. A rejected option comes back only with new evidence.
Newest first. Present-tense status lives in `STATE.md`.

## 9 Dec 2026: hero text, business directions, car parts, short footer (`v6/`)

| Decision | Rejected | Why |
|---|---|---|
| Hero keychain reads «3D PRINT» over «CRAFT», each line centred, one base under both | «ΙΔΕΑ» | Owner's request (9 Dec). The base tracer follows one outer edge, so the lines sit close (0.98 × letter size) for their margins to fuse; at 1.18 «CRAFT» floated with no base (owner caught it) |
| «Για ιδιώτες / Για επιχειρήσεις» switch centred | Left-aligned | Owner's request |
| Business directions: **four**, the index pinned on the left while they scroll (layout A); on phones a one-line pinned strip «02 / 04 · …» with a progress bar | B stacking cards; C one photo stage; keeping three cards in a grid | Owner chose A from three mock-ups. It works like the homepage collection. B hides a card's text under the next on a phone |
| Fourth direction: car parts, with samples cut from the studio's TikTok videos (BMW sunroof slider, VW T4 shift knob, tractor shift plate) | Ferrari and Hyundai N keychains; frames showing a brand logo | Other companies' logos do not belong on a client's sales page; frames were cropped below the logos and captions. No prices: the button goes to the contact form with the subject pre-selected |
| Tractor plate shown as the clean drawing, captioned «σχέδιο» | The tractor-mounted photo | That photo may show the original worn plate, not the print. Owner to confirm; swap if it is the print |
| Website direction shows a screenshot of this site, captioned as ours | No image; a made-up mock-up | Honest and real. Refresh it from `screenshots/01-home-desktop.png` when the homepage changes |
| Header icon: the supermarket trolley (Tabler "shopping-cart", outline, MIT) | Basket (built first, same day); trolley with plus; shopping bag | Owner: the basket looked wrong, asked for the classic e-shop trolley; picked it from four rendered options (9 Dec) |
| Car parts are interactive: ONE part in 3D (procedural, «3D προεπισκόπηση · όχι CAD») turns as the page scrolls and by dragging; chips switch shift knob / shift plate / sunroof slider; the real print sits as a corner photo; photos alone without WebGL | Three square photos (looked like screenshots, owner); A three 3D viewers side by side; C tilting photo cards | Owner chose B (9 Dec). One viewer keeps phones light, and Three.js loads only near the section |
| **Partial reversal:** the header's request-list button is a basket icon (Tabler "basket", outline, MIT) with the count as a corner badge, hidden at 0. Behind it, still the request list: no prices, no checkout. Spoken label «Λίστα αιτήματος, N αντικείμενα» | The word «Λίστα» with a count pill | Owner asked for the classic e-shop basket (9 Dec), after being told it suggests buying. The 6 Dec "no cart" rule stands for what the list does; only the icon changed |
| Business homepage ends on a short footer strip after the form, then the consumer side carries on; the service pages keep the full footer | Short footer everywhere | Owner's choice. Visitors landing on a service page from search still need the full links |

## 7 Dec 2026: audience switch, socials, making, collection, footer loop (`v6/`)

| Decision | Rejected | Why |
|---|---|---|
| **Reversal:** the header links to the studio's two social accounts, Instagram `@3dprintcraft` and TikTok `@3d.print_craft`, as round icon buttons (official Simple Icons shapes) | The earlier rule "no external links, handles as plain text" | Owner asked for real social links next to the e-shop (7 Dec). `check.mjs` allows exactly these two URLs and still fails any other external link |
| TikTok handle is `@3d.print_craft` | `@3dprintcraft` | `@3dprintcraft` on TikTok belongs to a Malta studio. `@3d.print_craft` links back to the owner's Instagram |
| «Για ιδιώτες / Για επιχειρήσεις» switch under the header, on every page | A toggle only in the footer; a dropdown | Owner wanted a business visitor to switch at the top, and to get back to consumer easily |
| Full nav from 1320 px, menu button below; header socials from 600 px | Nav from 1100 px | Measured: the Greek nav plus icons needs ~1,250 px. At 1,024 px the old header overflowed |
| «Τα έργα μας» replaces «Οι δουλειές μας» | | Owner's wording (7 Dec) |
| Making photos: caption under the photo, never over it | Caption overlaid on the photo | Owner: the captions covered the images. Mock-up option A chosen |
| The making printer is drawn in its own pass into the `.print-stage` window, with a camera fitted to that window every frame | Keeping it in the shared full-screen view | In the shared view the printer stayed still while its window scrolled, so the text panels cropped it, and it was taller than the window |
| Printer redesigned as an open-frame CoreXY: stone body, aluminium frame, sinking bed | The graphite bed-slinger | Graphite on the graphite background disappeared. The owner said the 3D looked poor |
| Collection (04): real portfolio photos float in the 3D space, plus the NFC stand turning with scroll | Procedural models only; photos only | Owner's choice (7 Dec); the NFC stand is the one object picked to turn |
| **Reversal:** the collection scrolls **vertically** on every screen. Desktop: the 3D stage sticks on the left (stand turning, photos rising behind it) while the cards scroll up on the right. Phones: heading, stage band, then compact cards in one column | The horizontal rail: pinned and scroll-driven on desktop, swiped on phones (6 Dec) | Owner: the effect must be vertical so it suits the phone too (7 Dec). Layout A chosen. Removes the only GSAP pin on the page, and with it the 960px resize bug |
| Product cards pick their layout from the list's own width (container query): compact rows below 616px, full cards two or more a row above | Breakpoints on the window width | The list is narrow in two places, phones and the 960–1279px desktop column, and the window width cannot tell them apart |
| Collection photos are placed and faded by their **edges**, and show only inside the 3D stage: gone by the time their top edge meets the stage top, faded in as their bottom edge rises past the stage bottom | Placing and fading by the photo's centre; photos travelling the whole screen | Measured on the 375px phone screenshot: centre placement let a photo cover the hint line «Κάθε κάρτα οδηγεί…» and run off the right edge, and photos drifting below the band showed in the gaps between cards |
| Footer loop: the business homepage continues below the consumer footer on the same page; the address changes to `/business/` on entering; the business page ends leading back to consumer | Jumping to the business page on overscroll | Owner's choice (7 Dec). Normal scroll, Back and links keep working |
| Loop built as: fetch the other page near the footer, append its parts after the footer (`src/js/lib/continuation.js`); `history.replaceState` for the address; a temporary `<base>` holding the original address while it is swapped; the appended `<h1>` demoted to `<h2>`. Business → consumer appends the 9 product cards and the consumer footer, then a link to the homepage | Stamping the business sections into `index.html` at build time; `pushState`; appending the whole consumer homepage under the business page | Build-time copies would make the homepage repeat the business page for search engines. `pushState` would add a Back step per crossing. Swapping the address alone breaks every relative link (`./shop.html` → `/business/shop.html`); the `<base>` prevents that. The consumer homepage needs its 3D canvas, so the cards are what carries over |

## 6 Dec 2026: V6 "Infinite Workshop" build (`v6/`)

| Decision | Rejected | Why |
|---|---|---|
| V6 stays static multi-page HTML with a small build script (`v6/tools/build.mjs`) | Next.js / Astro (workspace default) | The brief asked to transform V5, which is static. No server needs (no login, cart or database). Partials and data are already split, so a later move to Astro stays cheap |
| No prices, no cart: a **request list** sent for a quote | Cart showing "price on request"; invented prices | No prices were supplied, and the brief forbids inventing them. A cart without prices reads as broken |
| Native scroll; the 3D eases toward scroll-driven key poses | Lenis smooth scroll; scroll-jacking | Keeps keyboard, history, deep links, find-in-page and touch intact (a brief requirement) |
| One fixed WebGL canvas on the homepage | One canvas per scene | One context and one render loop, no context-limit crashes on phones |
| "Infinite" loop = the last scroll pose equals the first, plus a link to `#top` | Real infinite scroll / wrapping the page | A real loop traps scrolling and breaks history. The brief forbids that |
| 3D models are procedural code, labelled «3D προεπισκόπηση · όχι CAD» | Presenting them as product geometry | No STL/3MF files were supplied. Upgrade path: load the real files with `STLLoader`/`3MFLoader` |
| Letters are real extruded glyphs (Inter Tight / Comfortaa / Literata, Greek + Latin) | Generic 3D text font | The name the visitor types is the name the 3D shows |
| img2threejs read, **not run** | Running its pipeline | It needs one reference image per fixed object plus its Python tooling. V6 models are parametric (any name, any font) |
| Image policy: real photo > Pexels (credited) > AI (captioned) | AI images where real photos exist | Honesty. AI slots P1/P3/P4/P5 fill in when the owner supplies the files; P2 has no slot because a real macro photo covers it |
| Visual mockups skipped; built straight away | Workspace rule "propose UI visually before building" | The brief said "do not stop at planning". This reversal applies to this build only |
| Figma not used | Figma MCP | The connector needs `/mcp` authorization, which was not available in the session |
| Local `serve` runs with `cleanUrls: false` (`v6/serve.json`) | Default clean URLs | Its `.html → /path` redirect dropped query strings (`?from=list`, `?text=`), which broke the request list and the studio links locally |
| Product cards without a photo use a render of the model, captioned as a 3D preview | Logo placeholder; an unlabelled render | A logo says nothing about the product. An unlabelled render could pass for a photo |
| Name keychain base = ONE merged outline (letters + ring tab), rasterised, blurred, traced, with a 5-step rounded bevel (`v6/src/js/three/text.js`) | A grown outline per letter plus a separate tab mesh | The owner said the keychain was "not in the whole" and asked for rounder edges. The real ZETA keychain is one smooth piece. Per-letter outlines left seams and boxy corners |
| Keychain ring placed by where its wire crosses the tab, so it always threads the hole | Placing the ring by its centre | The tilted ring's crossing point sat ~2 mm above the hole and pierced the solid tab (owner's marked screenshot, 7 Dec) |
| Favicon = the round badge only, as a 3D coin baked with Three.js (GSAP easing) into 24 frames; a 2 KB script turns it once every 12 s while the tab is in front (`v6/tools/render-favicon.mjs`, `v6/src/js/lib/favicon-spin.js`) | Running Three.js live for the favicon; the square logo with its dark corners | A live 3D engine for a 32 px icon would cost ~600 KB on every page. Owner asked for the circle only, 3D, turning now and then |
| Favicon faces are unlit (exact logo colours), shaded by hand as they turn | Physically lit faces | Lighting tripled the brightness: arrow (20,118,216) rendered as (136,202,255) |
| Header and footer logo = the same round 3D badge as the favicon (`logo-badge-96/192.webp`) | The square logo with its dark corners | Owner asked for a clean circle, like the favicon (7 Dec) |
| Site copy in Greek, English words replaced: Κατάστημα, Στούντιο σχεδίασης, Επιχειρήσεις, βάσεις NFC, έργο, περιγραφή… Hero = «Οι ιδέες παίρνουν μορφή.» | "Ideas take form", English terms scattered through Greek sentences | Owner asked for mainly Greek text (7 Dec). Kept as-is: names (customers, photographers, 3DPrintCraft, product «Orbit»), file and material codes (STL, 3MF, PLA…), NFC, SEO, FDM, email |
| Hero headline sized from its column (`19cqi`), one word per line, no wrap | Window-based `vw` size | The longest Greek word ΠΑΙΡΝΟΥΝ is ~4.8em; at the old size it needed 842 px in a 560 px column |
| SEO: titles ≤ 60 chars with «Πάτρα» where it fits, descriptions 120–160, Twitter tags, Service schema on the 3 service pages | Longer brand-first titles; FAQPage schema | Audit with the seo-audit skill (7 Dec). Google shows FAQ rich results only for government and health sites, so FAQ schema would add nothing |
| Local tests use our own static server (`v6/tools/lib/server.mjs`) | `npx serve` inside the test run | Keeps query strings, returns real 404s, picks a free port, and always shuts down |
