// Copies the built site into a GitHub Pages checkout, as a preview hidden from search engines.
//   node tools/publish-pages.mjs <path-to-pages-checkout>
// Run `npm run build` first. Wipes everything in the checkout except .git, then copies only what a
// visitor needs: the pages, assets (not the original photos), favicon and 404 page. Every page gets
// <meta name="robots" content="noindex, nofollow">, so the preview never competes with the real
// domain in search (owner, 9 Dec 2026). robots.txt stays open on purpose: a crawler that is blocked
// by robots.txt never reads the noindex tag, and can still list the bare address.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const dest = process.argv[2] && path.resolve(process.argv[2]);
if (!dest || !fs.existsSync(path.join(dest, '.git'))) { console.error('usage: node tools/publish-pages.mjs <git checkout of the Pages repo>'); process.exit(1); }

for (const n of fs.readdirSync(dest)) if (n !== '.git') fs.rmSync(path.join(dest, n), { recursive: true, force: true });

const SERVED = ['index.html', '404.html', 'shop.html', 'customizer.html', 'community.html', 'contact.html', 'favicon.png', 'business', 'products', 'services', 'assets'];
const SKIP = [path.join('assets', 'img', 'src')];
let pages = 0, files = 0;
const copy = (rel) => {
  const from = path.join(ROOT, rel), to = path.join(dest, rel);
  if (SKIP.includes(rel)) return;
  if (fs.statSync(from).isDirectory()) { fs.mkdirSync(to, { recursive: true }); for (const n of fs.readdirSync(from)) copy(path.join(rel, n)); return; }
  if (rel.endsWith('.html')) {
    const html = fs.readFileSync(from, 'utf8');
    if (!html.includes('</head>')) throw new Error('no </head> in ' + rel);
    fs.writeFileSync(to, html.replace('</head>', '  <meta name="robots" content="noindex, nofollow">\n</head>'));
    pages++;
  } else fs.copyFileSync(from, to);
  files++;
};
for (const n of SERVED) if (fs.existsSync(path.join(ROOT, n))) copy(n); else throw new Error('missing ' + n + ' (run npm run build)');

fs.writeFileSync(path.join(dest, 'robots.txt'), 'User-agent: *\nAllow: /\n');
fs.writeFileSync(path.join(dest, '.nojekyll'), ''); // serve files as they are, no Jekyll processing
fs.writeFileSync(path.join(dest, 'README.md'), '# 3DPrintCraft — preview\n\nBuilt copy of the 3DPrintCraft V6 site, published for review. Hidden from search engines (noindex). Source: the 3DPrintCraft repository, folder v6. Regenerate with `node tools/publish-pages.mjs`.\n');
console.log(`publish: ${pages} pages, ${files} files → ${dest}`);
