# Test report: 3DPrintCraft V6

Run on 9 December 2026, Windows 11, Node, Playwright 1.65.2 (Chromium 1255, WebKit 2388).
Every figure below comes from that run. Nothing here is estimated.

## Result

| Step | Command | Result |
|---|---|---|
| Model renders | `node tools/render-models.mjs` | 8 renders + `og-default.jpg` written |
| Build | `node tools/build.mjs` | 19 pages built |
| Static checks | `node tools/check.mjs` | **Passed.** 19 pages, 1077 internal references, 18 sitemap URLs |
| Browser tests | `node tools/test-browser.mjs` | **118 passed, 0 failed** in 258 s |

To run all of it again, use `npm run verify`.

## What the browser tests cover

| Group | What it checks |
|---|---|
| A. Every page × 4 browsers | Chromium desktop, Chromium phone (touch), WebKit desktop, WebKit iPhone. No JavaScript errors, no failed files, no sideways scroll, every image loads |
| B. Homepage (desktop + phone) | The 3D world starts, the six scenes advance with scroll, the step read-outs update, the loop link returns to the top, keyboard and deep links work. Collection (04): on desktop the 3D stage stays put while the cards scroll past it; on the phone the cards stack in one column and nothing scrolls sideways. Below the footer the business homepage carries on, the address changes to `/business/`, and it changes back on scrolling up |
| C. Product page + request list | 3D viewer mounts, adding to the list updates the badge, the list survives a reload, the contact form receives it |
| D. Custom Studio | Typing a name updates the summary, URL and dimensions; unsupported characters are reported; reset returns to the default keychain; the URL restores a design |
| E. Shop and business | Filters work, B2B pages carry no consumer request list, the NFC page viewer mounts. Below the business footer the consumer product cards carry on and the address follows |
| F. Reduced motion | Tall scroll scenes collapse, the ticker stops, no errors |
| G. No WebGL | Homepage shows photo fallbacks, studio shows a flat preview that still updates, product pages explain the missing 3D |

The static checks validate the HTML, test every internal link, anchor and image path, and confirm:

- no external links to the old site
- one `h1` per page
- titles, descriptions, canonical URLs and `og:image` on every page
- valid JSON-LD with no prices, offers or reviews
- no € amounts anywhere
- a sitemap that matches the pages

## Performance (reported, not pass/fail)

Measured on a local server with software rendering (SwiftShader, no graphics card), so frame rate is far below a real device.

| Measure | Value |
|---|---|
| DOMContentLoaded / load | 1400 ms / 1436 ms |
| Largest Contentful Paint | 1616 ms |
| Bytes at the load event | 348 KB (Three.js not yet loaded) |
| Bytes once the 3D world starts | 1019 KB uncompressed; Brotli on the host sends roughly a third |
| Frames per second | 8 fps (software rendering only) |

## Not verified here

- **Real phones.** Touch scrolling, frame rate and battery use were tested in emulation only. Open the homepage and the studio on an actual iPhone and Android phone, and check the scenes scroll smoothly and the keychain can be dragged.
- **Collection and footer loop on a real phone.** Check that the 3D band in section 04 scrolls smoothly with the cards, and that the address bar changes to `/business/` below the footer in Safari on an iPhone. Emulation cannot show either.
- **Real hosting.** Security headers in `_headers` and compression take effect only on the host.
- **Real product geometry.** The 3D models are procedural previews, labelled as such, not CAD files.

## Screenshots

In `screenshots/`: `01-home-desktop`, `02-home-mobile`, `03-product-universe`, `03-product-universe-mobile`, `04-shop`, `05-product-detail`, `05b-product-detail-3d`, `06-custom-studio`, `07-b2b-home`.
