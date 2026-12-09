// Builds the site in place. Run after any change to src/, data/ or a page:   npm run build
//
//  1. Copies the self-hosted web fonts out of node_modules.
//  2. Bundles src/js → assets/js/app with esbuild (minified, split into shared chunks;
//     Three.js and GSAP are only downloaded by pages that use them).
//  3. Stamps the shared header, footer, request-list drawer and <head> basics into every page,
//     between markers such as <!-- @header consumer current=shop --> … <!-- /@header -->.
//     Edit the partials HERE, never inside a page between markers — the build overwrites it.
//  4. Generates products/*.html, the shop grid and the homepage rail from data/products.json.
//  5. Writes sitemap.xml.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { siInstagram, siTiktok } from 'simple-icons';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = 'https://3dprintcraft.gr';
const rel = p => path.join(ROOT, p);
const read = p => fs.readFileSync(rel(p), 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(rel(p)), { recursive: true }); fs.writeFileSync(rel(p), s); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const catalogue = JSON.parse(read('data/products.json'));
const images = JSON.parse(read('data/image-manifest.json'));
const colour = id => catalogue.colours.find(c => c.id === id);

/* ---------- 1. Fonts ---------- */
const FONT_FILES = [
  ['@fontsource-variable/inter-tight', 'inter-tight-latin-wght-normal.woff2'],
  ['@fontsource-variable/inter-tight', 'inter-tight-greek-wght-normal.woff2'],
  ['@fontsource-variable/inter', 'inter-latin-wght-normal.woff2'],
  ['@fontsource-variable/inter', 'inter-greek-wght-normal.woff2'],
  ['@fontsource/comfortaa', 'comfortaa-latin-700-normal.woff2'],
  ['@fontsource/comfortaa', 'comfortaa-greek-700-normal.woff2'],
  ['@fontsource/literata', 'literata-latin-700-normal.woff2'],
  ['@fontsource/literata', 'literata-greek-700-normal.woff2'],
];
fs.mkdirSync(rel('assets/fonts/web'), { recursive: true });
for (const [pkg, file] of FONT_FILES) fs.copyFileSync(rel(`node_modules/${pkg}/files/${file}`), rel(`assets/fonts/web/${file}`));

/* ---------- 2. JavaScript ---------- */
fs.rmSync(rel('assets/js/app'), { recursive: true, force: true });
const js = await esbuild.build({
  entryPoints: { site: 'src/js/site.js', home: 'src/js/entries/home.js', product: 'src/js/entries/product.js', customizer: 'src/js/entries/customizer.js' },
  absWorkingDir: ROOT, outdir: 'assets/js/app', bundle: true, splitting: true, format: 'esm',
  // V6_DEV=1 keeps real variable names in browser errors (debugging only; never ship it).
  minify: process.env.V6_DEV !== '1', sourcemap: false, target: ['es2020', 'safari15'], chunkNames: 'chunks/[name]-[hash]',
  legalComments: 'none', metafile: true, logLevel: 'warning',
});
const jsReport = Object.entries(js.metafile.outputs).map(([f, o]) => [f.replace('assets/js/app/', ''), Math.round(o.bytes / 1024)]);

/* ---------- Helpers ---------- */
const depthOf = file => file.split('/').length - 1;
// The 404 page can be served at any address (/a/b/missing), so its links must be absolute.
const rootOf = file => file === '404.html' ? '/' : '../'.repeat(depthOf(file)) || './';
const cleanUrl = file => {
  let u = '/' + file.replace(/index\.html$/, '').replace(/\.html$/, '');
  return SITE + u;
};
function img(base, r, { sizes = '100vw', alt = '', cls = '', lazy = true, priority = false } = {}) {
  const m = images[base];
  if (!m) throw new Error(`Missing image in manifest: ${base} — run npm run images`);
  const srcset = m.widths.map(w => `${r}assets/img/photos/${base}-${w}.webp ${Math.min(w, m.w)}w`).join(', ');
  const mid = m.widths.includes(1200) ? 1200 : m.widths.at(-1);
  return `<img src="${r}assets/img/photos/${base}-${mid}.webp" srcset="${srcset}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${lazy ? ' loading="lazy" decoding="async"' : ''}${priority ? ' fetchpriority="high"' : ''}>`;
}
// Path of the widest generated file not above `want`. Small originals only have a 640 file,
// so never hard-code -1200: it 404s for them.
function photoAt(base, want = 1200) {
  const widths = images[base]?.widths ?? [640];
  const w = [...widths].reverse().find(x => x <= want) ?? widths[0];
  return `assets/img/photos/${base}-${w}.webp`;
}
const renderPath = model => `assets/img/renders/${model}.webp`;
const hasRender = model => model && fs.existsSync(rel(renderPath(model)));
function productMedia(p, r, sizes) {
  if (p.photos.length) return { html: img(p.photos[0].src, r, { sizes, alt: p.photos[0].alt }), kind: 'photo' };
  if (hasRender(p.model)) return { html: `<img src="${r}${renderPath(p.model)}" width="900" height="900" alt="3D προεπισκόπηση: ${esc(p.name)}" loading="lazy" decoding="async">`, kind: 'render' };
  return { html: `<img src="${r}assets/img/logo-512.webp" width="512" height="512" alt="" loading="lazy">`, kind: 'render' };
}
const firstImg = (p, r) => p.photos.length ? `${r}assets/img/photos/${p.photos[0].src}-640.webp` : hasRender(p.model) ? `${r}${renderPath(p.model)}` : `${r}assets/img/logo-192.webp`;

/* ---------- 3. Partials ---------- */
const CONSUMER_NAV = [
  ['shop', 'shop.html', 'Κατάστημα'],
  ['studio', 'customizer.html', 'Στούντιο'], // short in the header; the page is «Στούντιο σχεδίασης»
  ['printing', 'services/3d-printing.html', '3D εκτύπωση'],
  ['making', 'index.html#scene-making', 'Πώς φτιάχνεται'],
  ['contact', 'contact.html', 'Επικοινωνία'],
];
const BUSINESS_NAV = [
  ['business', 'business/index.html', 'Επισκόπηση'],
  ['nfc', 'business/services/nfc-gadgets.html', 'Αντικείμενα NFC'],
  ['web', 'business/services/web-design.html', 'Ιστοσελίδες'],
  ['b-contact', 'business/index.html#contact', 'Επικοινωνία'],
];
/* The studio's own social accounts (checked 7 Dec 2026: Instagram links to 3dprintcraft.gr,
   TikTok links back to that Instagram). The only external links on the site, on purpose.
   Icons: official brand shapes from Simple Icons (CC0), one colour via currentColor. */
const SOCIAL = [
  { label: 'Instagram', handle: '@3dprintcraft', href: 'https://www.instagram.com/3dprintcraft/', path: siInstagram.path },
  { label: 'TikTok', handle: '@3d.print_craft', href: 'https://www.tiktok.com/@3d.print_craft', path: siTiktok.path },
];
const socialLinks = cls => SOCIAL.map(s => `<a class="${cls}" href="${s.href}" target="_blank" rel="noopener" aria-label="${s.label} ${s.handle} (ανοίγει σε νέα καρτέλα)"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="${s.path}"/></svg></a>`).join('');

/* Private / business switch, right under the header on every page, so a business visitor never
   has to scroll to the footer to change side — and can always get back. */
function audienceSwitch(biz, r) {
  const item = (on, href, label) => `<a href="${r}${href}"${on ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<nav class="audience${biz ? ' audience--business' : ''}" aria-label="Για ιδιώτες ή για επιχειρήσεις"><div class="container"><div class="audience__seg">${item(!biz, 'index.html', 'Για ιδιώτες')}${item(biz, 'business/index.html', 'Για επιχειρήσεις')}</div></div></nav>`;
}

function header(kind, current, r) {
  const biz = kind === 'business';
  const nav = (biz ? BUSINESS_NAV : CONSUMER_NAV).map(([id, href, label]) => `<a href="${r}${href}"${id === current ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
  const brandHref = biz ? `${r}business/index.html` : `${r}index.html`;
  const actions = biz
    ? `<a class="btn btn--primary btn--small header-cta" href="${r}business/index.html#contact">Συζήτησε το έργο σου <span class="arrow" aria-hidden="true">↗</span></a>`
    : `<a class="btn btn--primary btn--small header-cta" href="${r}customizer.html">Φτιάξε το δικό σου <span class="arrow" aria-hidden="true">↗</span></a>
       <button class="list-trigger" type="button" data-drawer-open aria-haspopup="dialog"><span class="visually-hidden" data-list-label>Λίστα αιτήματος, 0 αντικείμενα</span><svg class="list-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M15 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17h-11v-14h-2"/><path d="M6 5l14 1l-1 7h-13"/></svg><span class="list-count" data-list-count data-empty="true" aria-hidden="true">0</span></button>`;
  return `<a class="skip-link" href="#main">Μετάβαση στο περιεχόμενο</a>
<div class="scroll-progress" data-scroll-progress aria-hidden="true"></div>
<header class="site-header${biz ? ' site-header--business on-dark' : ''}">
  <div class="container header-inner">
    <a class="brand" href="${brandHref}" aria-label="3DPrintCraft${biz ? ' για επιχειρήσεις' : ''} — αρχική">
      <img src="${r}assets/img/logo-badge-96.webp" srcset="${r}assets/img/logo-badge-96.webp 1x, ${r}assets/img/logo-badge-192.webp 2x" width="44" height="44" alt="">
      <span><span class="brand-name">3DPrint<span>Craft</span></span><span class="brand-sub">${biz ? 'Λύσεις για επιχειρήσεις' : 'Στούντιο · Πάτρα'}</span></span>
    </a>
    <nav class="nav" aria-label="${biz ? 'Πλοήγηση επιχειρήσεων' : 'Κύρια πλοήγηση'}">${nav}</nav>
    <div class="header-actions">
      <span class="header-social">${socialLinks('social-btn')}</span>
      ${actions}
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-nav" aria-label="Άνοιγμα μενού" data-menu-toggle><span class="bars" aria-hidden="true"></span></button>
    </div>
  </div>
</header>
<nav class="mobile-nav${biz ? ' mobile-nav--business' : ''}" id="mobile-nav" aria-label="Μενού" data-mobile-nav hidden>
  ${(biz ? BUSINESS_NAV : CONSUMER_NAV).map(([id, href, label]) => `<a href="${r}${href}"${id === current ? ' aria-current="page"' : ''}>${esc(label)} <span aria-hidden="true">→</span></a>`).join('\n  ')}
  ${biz ? `<a class="btn btn--primary" href="${r}business/index.html#contact">Συζήτησε το έργο σου</a>` : `<a class="btn btn--primary" href="${r}customizer.html">Φτιάξε το δικό σου</a>`}
  <div class="mobile-social">${socialLinks('social-btn')}</div>
</nav>
${audienceSwitch(biz, r)}`;
}
function footer(kind, r) {
  // The business homepage ends on its contact form, so its footer is one short strip
  // (owner, 9 Dec 2026); the consumer side then carries on below it (continuation.js).
  if (kind === 'short') return `<footer class="site-footer site-footer--short on-dark">
  <div class="container">
    <span class="footer-brand"><img src="${r}assets/img/logo-badge-96.webp" width="40" height="40" alt="" loading="lazy"> © 2026 3DPrintCraft · Πάτρα</span>
    <nav class="footer-short__links" aria-label="Σύνδεσμοι υποσέλιδου"><a href="${r}business/index.html#contact">Επικοινωνία</a><a href="${r}community.html">Τα έργα μας</a><a href="${r}index.html">Για ιδιώτες</a></nav>
    <div class="footer-short__social">${socialLinks('social-btn')}</div>
    <p class="footer-short__note">Έκδοση επίδειξης · οι φόρμες δεν στέλνουν δεδομένα</p>
  </div>
</footer>`;
  const biz = kind === 'business';
  const cols = biz
    ? [['Επιχειρήσεις', [['business/index.html', 'Επισκόπηση'], ['business/services/nfc-gadgets.html', 'Αντικείμενα NFC'], ['business/services/web-design.html', 'Ιστοσελίδες']]],
       ['Παραγωγή', [['business/index.html#solutions', '3D αντικείμενα με λογότυπο'], ['business/index.html#process', 'Πώς δουλεύουμε']]],
       ['Επικοινωνία', [['business/index.html#contact', 'Περιγραφή έργου'], ['community.html', 'Τα έργα μας']]],
       ['Για ιδιώτες', [['index.html', 'Δώρα & προσωποποίηση'], ['shop.html', 'Κατάστημα']]]]
    : [['Κατάστημα', [['shop.html', 'Όλα τα προϊόντα'], ['shop.html?category=personal', 'Ονόματα & μπρελόκ'], ['shop.html?category=home', 'Σπίτι & δώρα'], ['shop.html?category=lighting', 'Φωτισμός']]],
       ['Δημιούργησε', [['customizer.html', 'Στούντιο σχεδίασης'], ['services/3d-printing.html', 'Εκτύπωση δικού σου αρχείου']]],
       ['Το εργαστήριο', [['index.html#scene-making', 'Πώς φτιάχνεται'], ['community.html', 'Τα έργα μας'], ['contact.html', 'Επικοινωνία']]],
       ['Βοήθεια', [['contact.html#faq', 'Συχνές ερωτήσεις'], ['contact.html', 'Ζήτησε προσφορά']]]];
  return `<footer class="site-footer on-dark">
  <div class="container">
    <div class="footer-top">
      <div>
        <p class="footer-statement">${biz ? 'Αντικείμενα που <span>δουλεύουν</span> για την επιχείρησή σου.' : 'Οι ιδέες παίρνουν <span>μορφή.</span>'}</p>
        ${biz ? '' : `<a class="footer-business" href="${r}business/index.html">Είσαι επαγγελματίας; Λύσεις για επιχειρήσεις <span aria-hidden="true">↗</span></a>`}
      </div>
      <div class="footer-cols">
        ${cols.map(([h, links]) => `<div><h2>${esc(h)}</h2>${links.map(([href, l]) => `<a href="${r}${href}">${esc(l)}</a>`).join('')}</div>`).join('\n        ')}
      </div>
    </div>
    <div class="footer-bottom">
      <span class="footer-brand"><img src="${r}assets/img/logo-badge-96.webp" width="48" height="48" alt="" loading="lazy"> © 2026 3DPrintCraft · Πάτρα, Ελλάδα</span>
      <span>Έκδοση επίδειξης · οι φόρμες δεν στέλνουν δεδομένα · χωρίς πληρωμές μέσω διαδικτύου</span>
    </div>
  </div>
</footer>`;
}
function drawer(r) {
  return `<div class="drawer-overlay" data-drawer-overlay></div>
<aside class="drawer" data-drawer role="dialog" aria-modal="true" aria-labelledby="drawer-title" aria-hidden="true" inert>
  <div class="drawer-head"><h2 id="drawer-title">Λίστα αιτήματος</h2><button class="icon-btn" type="button" data-drawer-close aria-label="Κλείσιμο λίστας">×</button></div>
  <div class="drawer-items" data-drawer-items></div>
  <div class="drawer-foot">
    <a class="btn btn--primary" href="${r}contact.html?from=list" data-drawer-send>Στείλε τη λίστα για προσφορά <span class="arrow" aria-hidden="true">↗</span></a>
    <p>Δεν γίνεται χρέωση. Σου απαντάμε με τιμή, χρόνο παράδοσης και μεταφορικά πριν από οποιαδήποτε πληρωμή.</p>
  </div>
</aside>`;
}
/** Search-result description for a product: its summary plus where and how it is made,
 *  kept to the 120–160 characters search engines show (cut at a word if longer). */
function productDescription(p) {
  const tail = ' Κατά παραγγελία, με 3D εκτύπωση στην Πάτρα. Δες το σε 3D και ζήτησε προσφορά.';
  let s = p.summary.trim().replace(/\.?$/, '.') + tail;
  if ([...s].length > 160) s = s.slice(0, 158).replace(/\s+\S*$/, '') + '…';
  return s;
}

function head(file, html) {
  const r = rootOf(file);
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '3DPrintCraft';
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  const noindex = /<meta name="robots" content="noindex/.test(html);
  const ogImage = html.match(/<!-- og:image (\S+) -->/)?.[1] ?? 'assets/img/og-default.jpg';
  return `<meta name="theme-color" content="#252831">
  <link rel="icon" href="${r}favicon.png" type="image/png" sizes="48x48">
  <link rel="apple-touch-icon" href="${r}assets/img/apple-touch-icon.png">
  ${noindex ? '' : `<link rel="canonical" href="${cleanUrl(file)}">`}
  <meta property="og:site_name" content="3DPrintCraft">
  <meta property="og:locale" content="el_GR">
  <meta property="og:type" content="${file.startsWith('products/') ? 'product' : 'website'}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${cleanUrl(file)}">
  <meta property="og:image" content="${SITE}/${ogImage}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${desc}">
  <link rel="preload" href="${r}assets/fonts/web/inter-tight-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${r}assets/fonts/web/inter-tight-greek-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${r}assets/css/v6.css">
  <script src="${r}assets/js/boot.js"></script>
  <script type="module" src="${r}assets/js/app/site.js"></script>`;
}

/* ---------- 4. Generated blocks ---------- */
function productCard(p, r, i) {
  const media = productMedia(p, r, '(min-width: 960px) 30vw, (min-width: 600px) 45vw, 92vw');
  const cat = catalogue.categories.find(c => c.id === p.category);
  const swatches = p.colours.slice(0, 6).map(id => `<i style="background:${colour(id).hex}" title="${esc(colour(id).name)}"></i>`).join('');
  return `<article class="product-card reveal" data-category="${p.category}">
  <div class="product-card__media${media.kind === 'render' ? ' product-card__media--render' : ''}">${media.html}
    <span class="badge">${esc(p.tag)}</span>${p.model ? '<span class="badge badge--3d">3D</span>' : ''}${media.kind === 'render' ? '<span class="media-note">3D προεπισκόπηση · φωτογραφία σύντομα</span>' : ''}</div>
  <div class="product-card__body">
    <h3><a href="${r}products/${p.slug}.html">${esc(p.name)}</a></h3>
    <p>${esc(p.summary)}</p>
    <div class="product-card__meta"><span class="swatch-dots" role="img" aria-label="${p.colours.length} χρώματα">${swatches}</span><span class="go" aria-hidden="true">${esc(cat.name)} →</span></div>
  </div>
</article>`;
}
function shopGrid(r) {
  return `<div class="product-grid" id="products">\n${catalogue.products.map((p, i) => productCard(p, r, i)).join('\n')}\n</div>`;
}
function rail(r) {
  return catalogue.products.map((p, i) => {
    // Card widths: phones 38% of the row, tablets half the row, desktop a column of the right half.
    const media = productMedia(p, r, '(min-width: 960px) 340px, (min-width: 600px) 46vw, 36vw');
    const opts = p.model ? ` data-model="${p.model}" data-model-options="${esc(JSON.stringify(p.modelOptions || {}))}"` : '';
    return `<a class="rail-card" href="${r}products/${p.slug}.html" data-rail-card${opts}>
  <div class="rail-card__media">${media.html}${media.kind === 'render' ? '<span class="media-note">3D προεπισκόπηση</span>' : ''}</div>
  <span class="rail-card__num">${String(i + 1).padStart(2, '0')}</span>
  <div class="rail-card__body"><h3>${esc(p.name)}</h3><p>${esc(p.summary)}</p><span class="rail-card__go">Δες το προϊόν →</span></div>
</a>`;
  }).join('\n');
}

function productPage(p) {
  const file = `products/${p.slug}.html`;
  const r = '../';
  const cat = catalogue.categories.find(c => c.id === p.category);
  const hasPhotos = p.photos.length > 0;
  const firstTab = hasPhotos ? 'photos' : '3d';
  const related = catalogue.products.filter(x => x.slug !== p.slug).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 3);
  const roleLabel = { base: 'Χρώμα βάσης', translucent: 'Υλικό' };
  const status = p.photoStatus === 'real' ? 'Πραγματικές φωτογραφίες από το εργαστήριο.'
    : p.photoStatus === 'technique' ? 'Φωτογραφίες της ίδιας τεχνικής σε άλλο αντικείμενο.'
    : 'Μόνο 3D προεπισκόπηση — δεν υπάρχει ακόμα φωτογραφία τυπωμένου κομματιού.';
  const jsonLd = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': 'Product', name: p.name, alternateName: p.nameEn, description: p.summary, category: cat.name,
        brand: { '@type': 'Brand', name: '3DPrintCraft' }, url: cleanUrl(file),
        ...(hasPhotos ? { image: p.photos.map(ph => `${SITE}/assets/img/photos/${ph.src}-1200.webp`) } : {}),
        material: p.specs.find(s => s[0] === 'Υλικό')?.[1] },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Αρχική', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Κατάστημα', item: `${SITE}/shop` },
        { '@type': 'ListItem', position: 3, name: p.name, item: cleanUrl(file) }] },
    ],
  };
  const gallery = hasPhotos ? `<div class="media-panel" id="panel-photos" role="tabpanel" aria-labelledby="tab-photos"${firstTab === 'photos' ? '' : ' hidden'} data-gallery>
        <div class="gallery-main">${img(p.photos[0].src, r, { sizes: '(min-width: 960px) 55vw, 100vw', alt: p.photos[0].alt, lazy: false, priority: true }).replace('<img ', '<img data-gallery-main ')}</div>
      </div>` : '';
  const thumbs = p.photos.length > 1 ? `<div class="thumbs" role="group" aria-label="Φωτογραφίες προϊόντος">${p.photos.map((ph, i) => {
    const m = images[ph.src];
    const srcset = m.widths.map(w => `${r}assets/img/photos/${ph.src}-${w}.webp ${Math.min(w, m.w)}w`).join(', ');
    return `<button type="button" data-thumb data-full="${r}${photoAt(ph.src)}" data-srcset="${srcset}" data-alt="${esc(ph.alt)}" aria-current="${i === 0}" aria-label="Φωτογραφία ${i + 1}: ${esc(ph.alt)}"><img src="${r}assets/img/photos/${ph.src}-640.webp" alt="" width="76" height="76" loading="lazy"></button>`;
  }).join('')}</div>` : '';
  const viewer = p.model ? `<div class="media-panel" id="panel-3d" role="tabpanel" aria-labelledby="tab-3d"${firstTab === '3d' ? '' : ' hidden'}>
        <div class="viewer" data-viewer="${p.model}" data-options="${esc(JSON.stringify(p.modelOptions || {}))}" tabindex="0" role="img" aria-label="3D προεπισκόπηση: ${esc(p.name)}. Βελάκια για περιστροφή, συν και πλην για μεγέθυνση.">
          <span class="viewer-label">3D προεπισκόπηση · όχι CAD</span>
          <p class="viewer-status">Φόρτωση 3D…</p>
        </div>
      </div>` : '';
  const tabs = hasPhotos && p.model ? `<div class="media-tabs" role="tablist" aria-label="Προβολή προϊόντος">
        <button type="button" class="chip is-active" role="tab" id="tab-photos" aria-controls="panel-photos" aria-selected="true" data-tab="photos">Φωτογραφίες</button>
        <button type="button" class="chip" role="tab" id="tab-3d" aria-controls="panel-3d" aria-selected="false" tabindex="-1" data-tab="3d">3D προβολή</button>
      </div>` : '';
  const role = p.model ? (['pendant', 'coaster', 'lithophane'].includes(p.model) ? (p.model === 'lithophane' ? 'accent' : 'base') : 'base') : 'base';
  const swatches = `<fieldset class="option-group">
          <legend>${p.model === 'pendant' ? 'Υλικό' : 'Χρώμα'} <output data-swatch-name>${esc(colour(p.colours[0]).name)}</output></legend>
          <div class="swatches" role="radiogroup" aria-label="Χρώμα" data-swatches data-role="${role}">
            ${p.colours.map((id, i) => `<button type="button" class="swatch" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-colour="${id}" data-name="${esc(colour(id).name)}" style="background:${colour(id).hex}" aria-label="${esc(colour(id).name)}"></button>`).join('')}
          </div>
          <input type="hidden" name="colour" value="${p.colours[0]}">
        </fieldset>`;
  const body = `
<main id="main">
  <div class="container">
    <nav aria-label="Διαδρομή"><ol class="breadcrumb" style="margin-top:24px"><li><a href="${r}index.html">Αρχική</a></li><li><a href="${r}shop.html">Κατάστημα</a></li><li><a href="${r}shop.html?category=${cat.id}">${esc(cat.name)}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>
    <div class="pdp">
      <div class="pdp-media">
        ${tabs}
        ${gallery}
        ${viewer}
        ${firstTab === 'photos' ? thumbs : ''}
        <p class="status-line"><i aria-hidden="true"></i>${status}${p.model ? ' Το 3D μοντέλο είναι ενδεικτική προεπισκόπηση σε κώδικα, όχι αρχείο εκτύπωσης.' : ''}</p>
        ${p.photoNote ? `<p class="notice">${esc(p.photoNote)}</p>` : ''}
      </div>
      <div class="pdp-info">
        <span class="eyebrow">${esc(cat.name)}</span>
        <h1 class="h2">${esc(p.name)}</h1>
        <p class="lead">${esc(p.summary)}</p>
        <form class="stack" data-add-form data-slug="${p.slug}" data-name="${esc(p.name)}" data-img="${firstImg(p, r)}">
          ${swatches}
          <div class="option-group"><label for="qty" style="font-weight:650">Ποσότητα</label>
            <div class="buy-row">
              <div class="qty"><button type="button" data-qty-step="-1" aria-label="Μείωση ποσότητας">−</button><input id="qty" name="qty" type="number" min="1" max="99" value="1" inputmode="numeric" data-qty-input><button type="button" data-qty-step="1" aria-label="Αύξηση ποσότητας">+</button></div>
              <button class="btn btn--primary" type="submit">Πρόσθεσε στη λίστα</button>
              ${p.customizer ? `<a class="btn btn--ghost" href="${r}customizer.html?t=${p.customizer}">Προσωποποίησέ το</a>` : ''}
            </div>
          </div>
          <div class="added-toast" role="status" data-added hidden><span data-added-text></span> <button class="text-link" type="button" data-drawer-open style="color:var(--cobalt-soft);min-height:auto">Άνοιγμα λίστας</button></div>
          <p class="price-note">Τιμή κατόπιν προσφοράς: εξαρτάται από μέγεθος, χρώματα και ποσότητα. Σου απαντάμε πριν από οποιαδήποτε χρέωση.</p>
        </form>
        <div class="stack-sm">${p.description.map(d => `<p>${esc(d)}</p>`).join('')}</div>
        <dl class="specs">${p.specs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      </div>
    </div>
  </div>
  <section class="related" aria-labelledby="related-title">
    <div class="container">
      <div class="btn-row" style="justify-content:space-between;margin-bottom:32px"><h2 class="h3" id="related-title">Ίσως σου αρέσουν επίσης</h2><a class="text-link" href="${r}shop.html">Όλο το κατάστημα →</a></div>
      <div class="product-grid">${related.map((x, i) => productCard(x, r, i)).join('\n')}</div>
    </div>
  </section>
</main>`;
  const html = `<!DOCTYPE html>
<html lang="el" data-root="${r}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(p.name)} — 3D εκτύπωση | 3DPrintCraft</title>
  <meta name="description" content="${esc(productDescription(p))}">
  ${hasPhotos ? `<!-- og:image ${photoAt(p.photos[0].src)} -->` : hasRender(p.model) ? `<!-- og:image ${renderPath(p.model)} -->` : ''}
  <!-- @head --><!-- /@head -->
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <script type="module" src="${r}assets/js/app/product.js"></script>
</head>
<body>
<!-- @header consumer current=shop --><!-- /@header -->
${body}
<!-- @footer consumer --><!-- /@footer -->
</body>
</html>
`;
  return [file, html];
}

/* ---------- Write generated product pages ---------- */
fs.rmSync(rel('products'), { recursive: true, force: true });
for (const p of catalogue.products) { const [f, h] = productPage(p); write(f, h); }

/* ---------- Stamp partials into every page ---------- */
const walk = dir => fs.readdirSync(rel(dir), { withFileTypes: true }).flatMap(e => {
  const p = dir ? `${dir}/${e.name}` : e.name;
  if (e.isDirectory()) return ['node_modules', 'assets', 'src', 'tools', 'data', 'docs', 'screenshots', 'dist', 'test-results'].includes(e.name) ? [] : walk(p);
  return e.name.endsWith('.html') ? [p] : [];
});
const pages = walk('');
for (const file of pages) {
  let html = read(file);
  const r = rootOf(file);
  html = html.replace(/<html lang="el"[^>]*>/, `<html lang="el" data-root="${r}">`);
  html = html.replace(/<!-- @head -->[\s\S]*?<!-- \/@head -->/, () => `<!-- @head -->\n  ${head(file, html)}\n  <!-- /@head -->`);
  html = html.replace(/<!-- @header (\w+)(?: current=([\w-]+))? -->[\s\S]*?<!-- \/@header -->/, (_, kind, cur) => `<!-- @header ${kind}${cur ? ` current=${cur}` : ''} -->\n${header(kind, cur, r)}\n<!-- /@header -->`);
  html = html.replace(/<!-- @footer (\w+) -->[\s\S]*?<!-- \/@footer -->/, (_, kind) => `<!-- @footer ${kind} -->\n${footer(kind, r)}${kind === 'consumer' ? '\n' + drawer(r) : ''}\n<!-- /@footer -->`);
  html = html.replace(/<!-- @shop-grid -->[\s\S]*?<!-- \/@shop-grid -->/, () => `<!-- @shop-grid -->\n${shopGrid(r)}\n<!-- /@shop-grid -->`);
  html = html.replace(/<!-- @rail -->[\s\S]*?<!-- \/@rail -->/, () => `<!-- @rail -->\n${rail(r)}\n<!-- /@rail -->`);
  html = html.replace(/<!-- @swatches (\w+) -->[\s\S]*?<!-- \/@swatches -->/g, (_, role) => `<!-- @swatches ${role} -->${catalogue.colours.filter(c => c.id !== 'translucent').map(c => `<button type="button" class="swatch" data-colour="${c.id}" aria-pressed="false" aria-label="${esc(c.name)}" title="${esc(c.name)}" style="background:${c.hex}"></button>`).join('')}<!-- /@swatches -->`);
  // AI image slots (docs/v6-research/IMAGE-SOURCES.md, prompts P1–P5). Save p1-workshop.png etc.
  // in assets/img/src/ai/, run `npm run images && npm run build`, and the AI image replaces the
  // fallback, captioned as AI-generated. Fallback "-" = render nothing until the file exists.
  //   <!-- @aislot <ai-base> <fallback-base|-> "alt" sizes "fallback caption" [figure_classes] --><!-- /@aislot -->
  html = html.replace(/<!-- @aislot (\S+) (\S+) "([^"]*)" (\S+) "([^"]*)"(?: (\S+))? -->[\s\S]*?<!-- \/@aislot -->/g, (all, ai, fb, alt, sizes, cap, cls = 'figure') => {
    const open = all.slice(0, all.indexOf('-->') + 3);
    const useAi = Boolean(images[ai]);
    const base = useAi ? ai : fb !== '-' && images[fb] ? fb : null;
    if (!base) return `${open}<!-- /@aislot -->`;
    const caption = useAi ? 'Εικόνα ατμόσφαιρας, δημιουργημένη με AI.' : cap;
    return `${open}<figure class="${cls.replace(/_/g, ' ')}${useAi ? ' figure--ai' : ''}">${img(base, r, { alt, sizes: sizes.replace(/_/g, ' ') })}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure><!-- /@aislot -->`;
  });
  html = html.replace(/<!-- @img (\S+) "([^"]*)" (\S+) -->[\s\S]*?<!-- \/@img -->/g, (_, base, alt, sizes) => `<!-- @img ${base} "${alt}" ${sizes} -->${img(base, r, { alt, sizes: sizes.replace(/_/g, ' ') })}<!-- /@img -->`);
  write(file, html);
}

/* ---------- 5. Sitemap ---------- */
const indexable = pages.filter(f => !/(^|\/)404\.html$/.test(f) && !/<meta name="robots" content="noindex/.test(read(f)));
const today = new Date().toISOString().slice(0, 10);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.sort().map(f => `  <url><loc>${cleanUrl(f)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);

console.log(`build: ${pages.length} pages (${catalogue.products.length} product pages), sitemap ${indexable.length} URLs`);
console.log('js (KB):', jsReport.map(([f, k]) => `${f} ${k}`).join(' · '));
