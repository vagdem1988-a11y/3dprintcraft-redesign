# 3DPrintCraft — revised website concept / prototype

## Δομή

- `index.html` — mobile-first B2C homepage, αφιερωμένη αποκλειστικά σε 3D printing, προσωποποιημένα προϊόντα και δώρα.
- `shop.html` — consumer e-shop concept. Δεν εμφανίζει NFC stands ή web design υπηρεσίες.
- `customizer.html` — deterministic visual preview με τέσσερα templates: Classic Keychain, Layered Crest, Orbit Desk Sign και Architectural Arch.
- `services/3d-printing.html` — consumer-facing custom 3D printing service.
- `business/index.html` — ξεχωριστή πύλη για B2B υπηρεσίες.
- `business/services/nfc-gadgets.html` — NFC stands και business objects, αποκλειστικά μέσα στο B2B περιβάλλον.
- `business/services/web-design.html` — web/digital services, αποκλειστικά μέσα στο B2B περιβάλλον.
- `contact.html` — τοπική σελίδα επικοινωνίας και demo φόρμας.
- `community.html` — τοπική πύλη portfolio / social references χωρίς εξωτερικά clickable links.
- `assets/img/3dprintcraft-logo.png` — cropped copy του λογοτύπου που παρασχέθηκε στη συνομιλία, χωρίς αλλαγή σχεδίου/χρωμάτων.
- `assets/css/site.css` — shared responsive design system και brand overrides.
- `assets/js/site.js` — mobile navigation, scroll effects, shop filters, demo cart και Custom Studio preview.
- `MARKET-RESEARCH.md` — έρευνα ανταγωνισμού και κατευθύνσεις.

## Διαχωρισμός B2C / B2B

Το βασικό homepage και το Shop προβάλλουν μόνο consumer 3D printed products. Δεν εμφανίζουν NFC, business services ή web design στο κύριο menu. Η B2B ενότητα είναι ξεχωριστή διαδρομή στο ίδιο domain: `/business/` (στο στατικό prototype: `business/index.html`). Οι B2B υποσελίδες βρίσκονται κάτω από `/business/services/`. Συνδέεται διακριτικά από το footer του consumer site. Δεν απαιτείται subdomain ή δεύτερο domain.

Οι επαγγελματικές σελίδες έχουν δική τους πλοήγηση και δεν εμφανίζουν καλάθι καταναλωτικού e-shop.

## Custom Studio — όρια λειτουργικότητας

Το Custom Studio προσφέρει preview για τέσσερα προκαθορισμένα deterministic templates:

1. Classic keychain — μονό σώμα με τρύπα/κρίκο και επιγραφή.
2. Layered crest — shield geometry με εξωτερική δεύτερη στρώση και κεντρικό panel.
3. Orbit desk sign — ορθογώνια επιτραπέζια πινακίδα με διακοσμητικό orbit ring.
4. Architectural arch — αψιδωτή πινακίδα με πλαίσιο και διακοσμητικά στοιχεία.

Ο χρήστης αλλάζει κείμενο, δεύτερη γραμμή, γραμματοσειρά preview, κλίμακα και δύο χρώματα. Το CTA αποθηκεύει προσωρινά τις επιλογές στο sessionStorage και οδηγεί στην τοπική `contact.html` με συνοπτικό context.

**Δεν δημιουργείται STL/3MF, δεν εκτελείται CAD validation, δεν γίνεται αυτόματη προσθήκη στο καλάθι και δεν ξεκινά παραγωγή.** Η προεπισκόπηση είναι ενδεικτική 2.5D αναπαράσταση, όχι τελικό CAD render.

## Shop και τιμές

Οι τιμές είναι demo placeholders για δοκιμή της εμπειρίας και πρέπει να αντικατασταθούν από επιβεβαιωμένο τιμοκατάλογο. Το καλάθι αποθηκεύεται προσωρινά σε localStorage και το checkout οδηγεί στην τοπική `contact.html`, μεταφέροντας demo σύνοψη μέσω sessionStorage. Δεν αποστέλλεται email και δεν υπάρχει online πληρωμή, backend order management, stock ή courier calculation.

## Logo και χρώματα

Χρησιμοποιείται το logo που έδωσε ο χρήστης. Η νέα κύρια παλέτα βασίζεται στην εικόνα αναφοράς:
- Stone `#F1F0EA` — περίπου 60%, βασικό φόντο και ανοιχτές επιφάνειες.
- Graphite `#252831` — περίπου 30%, βασικό κείμενο, header accents και dark sections.
- Cobalt `#2F5BFF` — περίπου 10%, CTA, ενεργά στοιχεία, hover states και μικρές οπτικές έμφασεις.

Οι παραλλαγές `#353943`, `#2449DE` και `#6F8AFF` χρησιμοποιούνται μόνο ως υποστηρικτικές αποχρώσεις της ίδιας παλέτας.

## Εσωτερική πλοήγηση και σύνδεσμοι

Όλα τα clickable `<a>` links του prototype οδηγούν σε HTML αρχεία που περιλαμβάνονται στο πακέτο ή σε anchors μέσα σε αυτά. Δεν υπάρχουν clickable links προς το live website, Instagram, Cults3D ή mailto. Τα social handles εμφανίζονται ως απλό κείμενο στην `community.html`. Τα παλιά external links για email καταλήγουν στην τοπική `contact.html`.

Οι φόρμες και τα αιτήματα παραγγελίας λειτουργούν μόνο ως τοπική επιβεβαίωση demo. Δεν αποστέλλουν email ούτε αποθηκεύουν δεδομένα σε server. Για πραγματικές υποβολές απαιτείται backend ή ελεγμένη υπηρεσία φόρμας.

## Εικόνες

Χρησιμοποιούνται υπαρκτές εικόνες portfolio από `3dprintcraft.gr` και συμπληρωματικές Pexels φωτογραφίες για workshop / reference visuals. Η φωτογραφία Pexels της προσωποποιημένης πινακίδας στο Shop δηλώνεται ως εικόνα αναφοράς, όχι ως πραγματικό προϊόν του 3DPrintCraft.

Για production προτείνεται να αποθηκευτούν οι εικόνες σε owned CDN, με έλεγχο δικαιωμάτων, alt text, compression και responsive variants.

## Έλεγχος και επόμενα production steps

Πριν από πραγματικό launch απαιτούνται:
1. Επιβεβαίωση SKU, τελικών τιμών, διαστάσεων, υλικών, χρωμάτων και χρόνων παραγωγής.
2. Backend / database για προϊόντα, variants, orders και customer records.
3. Payment gateway, shipping rates, courier labels και order notifications.
4. Ασφαλές file-upload endpoint για STL/STEP/3MF και όρια μεγέθους/τύπων αρχείων.
5. CAD pipeline για approved templates μόνο εφόσον ζητηθεί στο επόμενο στάδιο.
6. Νομικές σελίδες, GDPR, returns, terms, cookie consent και φορολογική παραμετροποίηση.
7. Metadata, canonical URLs, sitemap, robots, structured data και browser/device QA.

## Pexels references used

- Jakub Zerdzicki — [3D printer in a workshop](https://www.pexels.com/photo/3d-printer-in-a-workshop-19588197/)
- Jakub Zerdzicki — [3D printer and tools in a workshop](https://www.pexels.com/photo/view-of-a-3d-printer-and-tools-in-a-workshop-19583512/)
- saro kala — [Outdoor display of personalized name plate](https://www.pexels.com/photo/outdoor-display-of-personalized-name-plate-30905475/) (used as a visual reference, not as a claimed 3DPrintCraft product)

Pexels license: https://www.pexels.com/license/

## Version 5 — Interactive 3D Product World

### New experience

- `index.html`: long-form scroll story with a sticky 3D stage. Four procedural product models are sequenced by scroll: keychain → layered crest → orbit desk sign → architectural arch.
- `shop.html`: interactive product viewer with five model choices (keychain, crest, desk sign, arch, coasters). Users can drag to rotate the model; keyboard focus and left/right arrow controls are supported.
- Product cards gain a restrained pointer tilt on fine-pointer devices.
- Existing reveal, ticker and progress effects remain; the new story adds scroll-scrubbed object rotation, floating depth, active chapter transitions and a horizontal product model selector.
- All interactive elements keep the Stone / Graphite / Cobalt palette and the B2C/B2B split.

### 3D implementation

`assets/js/product-world.js` uses Three.js r169 from jsDelivr and creates procedural geometry in browser code. It builds original low-complexity meshes from rounded extrusions, cylinders, torus geometry and custom shapes. No GLB, STL or image-derived mesh is shipped.

The current models are illustrative procedural interpretations of product categories, not dimensionally accurate CAD reconstructions of the physical products. A single portfolio image does not reveal hidden geometry. For exact product reconstruction, collect front/side/back/top references or CAD source files and run the img2threejs staged assessment/build/review pipeline.

### img2threejs source review and limitation

Reviewed the public `SKILL.md`, `README.md`, and license metadata at:
- https://github.com/img2threejs/img2threejs/blob/main/SKILL.md
- https://github.com/img2threejs/img2threejs

The current public skill describes itself as a code-only procedural Three.js reconstruction pipeline, not photogrammetry or mesh extraction. It specifies staged gates (`blockout → structural → form → material → surface → lighting → interaction → optimization`), an object spec, deterministic factory generation, and render-vs-reference review. License: Apache-2.0.

The environment could not resolve github.com during `git clone`, so the repository was not cloned and its Python validation/generation scripts were not run. V5 applies the code-first procedural geometry principle independently; it must not be described as a model generated or quality-gated by img2threejs.

### Motion and performance behavior

- One WebGL renderer per page, not one renderer per product card.
- Pixel ratio capped at 1.6; `powerPreference: low-power`.
- Scroll updates are coalesced with `requestAnimationFrame` and passive listeners.
- Canvas supports pointer drag and keyboard arrow rotation.
- `prefers-reduced-motion` disables continuous object motion and turns the long scroll story into a static readable sequence.
- Mobile uses a shorter sticky layout and smaller model scale.
- CSS 2.5D fallback remains visible when WebGL is unavailable or the CDN module fails to load.
- Three.js is loaded from jsDelivr at runtime; production should pin and self-host the dependency (or use an approved CDN with SRI) before launch.

### Awwwards-inspired interaction research

Patterns applied as design references, not copied site layouts:
- Scroll-synchronised storytelling and sticky visual stages.
- Product reveal with a scroll-linked camera/object transform.
- Horizontal selector for model switching.
- Progressive content reveals, micro-interactions and restrained pointer tilt.
- Mobile-first fallbacks and performance/accessibility checks.

Useful references:
- Awwwards mobile excellence guidelines: https://www.awwwards.com/mobile-excellence-guidelines.pdf
- Awwwards motion/performance resource: https://www.awwwards.com/brainfood-mobile-performance-vol3.pdf
- Awwwards example of real-time 3D product exploration (VanMoof case study): https://assets.awwwards.com/awards/gallery/2020/10/resn-vanmoof.pdf

### Verification

- `node --check` passes for `assets/js/site.js` and `assets/js/product-world.js`.
- HTML parsing and local relative-link audit pass for all 9 HTML pages.
- The browser screenshot attempt was blocked by the environment's browser policy (`ERR_BLOCKED_BY_ADMINISTRATOR`) for both localhost and file URLs. Therefore no visual browser QA or live WebGL runtime verification is claimed.
- Runtime 3D requires internet access to load the pinned Three.js CDN module. The CSS fallback is included for blocked/offline WebGL environments.

### Production follow-up

1. Self-host/pin Three.js and add integrity/version controls.
2. Replace illustrative models with approved product-specific geometry after multi-view reference collection.
3. Test on real iOS Safari and Android Chrome devices; measure LCP, INP, CLS and frame rate.
4. Add a low-power device threshold and a user-facing “reduce motion/3D” preference if analytics show a need.
5. Keep all purchase/cart behavior labelled as prototype until backend, stock, pricing and payment integration exist.
