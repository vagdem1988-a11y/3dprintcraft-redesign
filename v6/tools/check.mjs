// Static checks on the built site. No browser needed.   npm run check
//
//  1. HTML validity (html-validate, recommended rules minus a few deliberate choices)
//  2. Every internal link, script, stylesheet, image and srcset entry points at a real file,
//     and every #anchor exists on the target page
//  3. No <a href> leaves the site (never the old live site), except the two social accounts
//  4. Every page: lang, one <h1>, <title>, meta description, canonical (unless noindex), alt on images
//  5. Every JSON-LD block parses, and Product schema carries no offers/prices/reviews
//  6. No price strings anywhere in the pages
//  7. sitemap.xml lists exactly the indexable pages
// Exits with code 1 when anything fails, so it can gate a commit.
import fs from 'node:fs';
import path from 'node:path';
import { HtmlValidate } from 'html-validate';

const ROOT = path.resolve(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', 'assets', 'src', 'tools', 'data', 'docs', 'screenshots', 'dist', 'test-results']);
const walk = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
  const p = dir ? `${dir}/${e.name}` : e.name;
  if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(p);
  return e.name.endsWith('.html') ? [p] : [];
});
const pages = walk('').sort();
const problems = [];
const fail = (file, msg) => problems.push(`${file}: ${msg}`);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* 1. HTML validity */
const validator = new HtmlValidate({
  extends: ['html-validate:recommended'],
  rules: {
    'no-inline-style': 'off',          // small layout tweaks and swatch colours are set inline on purpose
    'no-trailing-whitespace': 'off',
    'attribute-boolean-style': 'off',
    'no-implicit-button-type': 'error',
    'prefer-native-element': 'off',    // role="radio" chips are deliberate (custom radiogroups with full keyboard support)
    'long-title': 'off',
    'heading-level': 'error',
    'unique-landmark': 'off',
    'no-redundant-role': 'off',
    'valid-id': 'off',
    'require-sri': 'off',              // everything is same-origin
    'tel-non-breaking': 'off',
    'text-content': 'error',
  },
});
for (const f of pages) {
  const report = await validator.validateString(read(f), f);
  for (const r of report.results) for (const m of r.messages) fail(f, `html-validate ${m.ruleId} line ${m.line}: ${m.message}`);
}

/* 2–6. Links, assets, SEO basics */
const idsOf = new Map();
const ids = f => {
  if (!idsOf.has(f)) idsOf.set(f, new Set([...read(f).matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  return idsOf.get(f);
};
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
let checkedRefs = 0;
for (const f of pages) {
  const html = read(f);
  const dir = path.posix.dirname(f);
  const is404 = f === '404.html';
  const refs = [];
  for (const m of html.matchAll(/<(a|link|script|img|source)\b[^>]*>/g)) {
    const tag = m[0], kind = m[1];
    const href = attr(tag, kind === 'a' || kind === 'link' ? 'href' : 'src');
    if (href) refs.push([kind, href]);
    const srcset = attr(tag, 'srcset');
    if (srcset) srcset.split(',').forEach(s => refs.push(['srcset', s.trim().split(/\s+/)[0]]));
    if (kind === 'img' && attr(tag, 'alt') === undefined) fail(f, `<img> without alt: ${tag.slice(0, 90)}`);
  }
  for (const [kind, ref] of refs) {
    if (/^(mailto:|tel:|data:|javascript:)/.test(ref)) { if (ref.startsWith('javascript:')) fail(f, `javascript: URL ${ref}`); continue; }
    if (/^https?:\/\//.test(ref)) {
      // The only allowed external links: the studio's own social accounts (owner's request, 7 Dec 2026).
      const SOCIAL_OK = ['https://www.instagram.com/3dprintcraft/', 'https://www.tiktok.com/@3d.print_craft'];
      if (kind === 'a') { if (!SOCIAL_OK.includes(ref)) fail(f, `external link ${ref}`); }
      else if (!/^https:\/\/3dprintcraft\.gr\//.test(ref)) fail(f, `external ${kind} ${ref}`);
      continue; // canonical / og URLs point at the future production domain
    }
    checkedRefs++;
    const [pathPart, hash] = ref.split('#');
    const clean = pathPart.split('?')[0];
    let target;
    if (!clean) target = f;
    else if (clean.startsWith('/')) target = clean.slice(1) || 'index.html';
    else target = path.posix.normalize(path.posix.join(dir, clean));
    if (target.endsWith('/')) target += 'index.html';
    if (!fs.existsSync(path.join(ROOT, target))) { fail(f, `broken ${kind} → ${ref}`); continue; }
    if (hash && target.endsWith('.html') && !ids(target).has(hash)) fail(f, `missing anchor #${hash} in ${target}`);
  }
  if (!/<html lang="el"/.test(html)) fail(f, 'missing lang="el"');
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail(f, `${h1} <h1> elements (want 1)`);
  if (!/<title>[^<]{10,}<\/title>/.test(html)) fail(f, 'missing or short <title>');
  const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  if (desc.length < 50) fail(f, `meta description too short (${desc.length})`);
  const noindex = /<meta name="robots" content="noindex/.test(html);
  if (!noindex && !/<link rel="canonical" href="https:\/\/3dprintcraft\.gr\//.test(html)) fail(f, 'missing canonical');
  if (!is404 && !/<meta property="og:image" content="https:\/\//.test(html)) fail(f, 'missing og:image');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      const s = JSON.stringify(data);
      if (/"offers"|"price"|"aggregateRating"|"review"/.test(s)) fail(f, 'JSON-LD claims a price, offer or review');
    } catch (e) { fail(f, `JSON-LD does not parse: ${e.message}`); }
  }
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  if (/€|\bEUR\b|\d+[.,]\d{2}\s?ευρ/i.test(text)) fail(f, 'price-like text found');
}

/* 6b. og:image targets exist locally */
for (const f of pages) {
  const og = read(f).match(/<meta property="og:image" content="https:\/\/3dprintcraft\.gr\/([^"]+)"/)?.[1];
  if (og && !fs.existsSync(path.join(ROOT, og))) fail(f, `og:image file missing: ${og}`);
}

/* 7. Sitemap */
const sitemap = read('sitemap.xml');
const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
const indexable = pages.filter(f => f !== '404.html' && !/<meta name="robots" content="noindex/.test(read(f)));
for (const f of indexable) {
  const canonical = read(f).match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canonical && !listed.has(canonical)) fail('sitemap.xml', `missing ${canonical}`);
}
if (listed.size !== indexable.length) fail('sitemap.xml', `${listed.size} URLs for ${indexable.length} indexable pages`);
if (!/Sitemap: https:\/\/3dprintcraft\.gr\/sitemap\.xml/.test(read('robots.txt'))) fail('robots.txt', 'no Sitemap line');

console.log(`check: ${pages.length} pages, ${checkedRefs} internal references, ${listed.size} sitemap URLs`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  problems.forEach(p => console.log('  ✗ ' + p));
  process.exit(1);
}
console.log('✓ all static checks passed');
