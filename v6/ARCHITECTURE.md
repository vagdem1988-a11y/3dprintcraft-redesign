# 3DPrintCraft — final information architecture

## Decision

**Same-domain architecture.** Consumer and business experiences live under `3dprintcraft.gr`, with separate navigation, page hierarchy and conversion paths.

## Public URL map

| Purpose | Recommended URL | Prototype file |
|---|---|---|
| Consumer homepage | `/` | `index.html` |
| Consumer shop | `/shop/` | `shop.html` |
| Custom Studio | `/custom-studio/` | `customizer.html` |
| Consumer custom printing | `/services/3d-printing/` | `services/3d-printing.html` |
| Business portal | `/business/` | `business/index.html` |
| Business NFC solutions | `/business/nfc-gadgets/` | `business/services/nfc-gadgets.html` |
| Business web & digital | `/business/web-design/` | `business/services/web-design.html` |
| Contact | `/contact/` | `contact.html` |
| Portfolio / community | `/community/` | `community.html` |

The prototype is static HTML, so the file paths are explicit. On deployment, configure clean URLs or rewrite rules to map the recommended public routes to these files, including `/contact/` and `/community/`. Do not create a subdomain.

## Navigation separation

### Consumer (B2C)

- Main navigation: Shop, Custom Studio, 3D Printing, How it works.
- Product discovery: gifts, keychains, home objects, functional prints and custom requests.
- No NFC business packages or Web Design in the primary navigation.
- Footer contains one discreet entry: “Είσαι επαγγελματίας; Business Solutions”.

### Business (B2B)

- Business navigation: Business overview, Branded 3D Objects, NFC Gadgets, Web & Digital, Contact.
- No consumer cart, consumer category filters or personalized gift merchandising.
- Business service pages link back to `/business/`, not into the consumer shop, except when a 3D printing capability is relevant to the project.

## Brand palette

- Stone `#F1F0EA` — target visual share approximately 60%.
- Graphite `#252831` — target visual share approximately 30%.
- Cobalt `#2F5BFF` — target accent share approximately 10%.

The same palette tokens are shared across B2C and B2B, while navigation, page structure and conversion paths remain separate.

## Internal link policy

All clickable anchors in the static prototype resolve to authored local HTML files or explicit section anchors within those files. No anchor navigates to the live website, social networks, email clients or third-party sites. External imagery may still be loaded from its original image host; image sources are not navigation links.

## SEO and technical rules

1. Keep all pages on the same host and use self-referencing canonical URLs on production pages.
2. Add `/business/`, `/business/nfc-gadgets/` and `/business/web-design/` to the XML sitemap.
3. Keep one sitemap and one robots.txt for the domain; do not create a separate B2B property solely for URL structure.
4. If the previous NFC/Web Design URLs were ever indexed, issue permanent 301 redirects to the new `/business/` routes.
5. Keep separate page titles, meta descriptions, H1s and structured data for B2C and B2B pages.
6. Track conversion events separately (`b2c_add_to_cart`, `custom_quote_request`, `b2b_brief_submit`) while keeping one analytics property, subject to consent configuration.
7. Share brand assets and CSS tokens, but keep navigation components and page-level content distinct.

## Important implementation note

The ZIP is a front-end concept. Clean URL rewrites, canonical tags, redirects, sitemap, server-side form handling, payments, order storage and analytics events must be configured in the actual hosting/deployment environment. The prototype alone does not activate these production services.


## V5 — Interactive 3D product experience

- Homepage includes a sticky scroll-story scene with four procedural product models.
- Shop includes one interactive WebGL product viewer and a five-model selector.
- `assets/js/product-world.js` owns procedural geometry, rendering, pointer controls, keyboard rotation and scroll-linked transforms.
- Three.js is imported as an ES module from jsDelivr (r169). For production, self-host/pin the dependency and validate integrity.
- Models are illustrative procedural meshes, not dimensionally accurate CAD reconstructions. The official img2threejs skill was reviewed, but its repo could not be cloned in this environment, so its staged scripts and quality gates were not run.
- Reduced-motion users receive a static, readable story; CSS fallback remains if WebGL fails.
