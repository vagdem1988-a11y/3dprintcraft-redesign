// Converts three open-licence fonts (OFL-1.1, via @fontsource) into Three.js "typeface JSON".
//
// Why: Three.js can only extrude real 3D letters from glyph outlines in this JSON format.
// The stock Three.js fonts are Latin-only, and this site is Greek first. So we read the
// real font files with opentype.js and write only the characters a name or a short
// message needs — Latin, Greek with accents, digits, a little punctuation.
//
// Output: assets/fonts/typeface/<id>.json, loaded on demand by the 3D text code.
// Every 3D letter on the site is therefore real font geometry, not a texture.
import opentype from 'opentype.js';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'assets/fonts/typeface');
fs.mkdirSync(OUT, { recursive: true });

const CHARS = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789',
  'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ', 'αβγδεζηθικλμνξοπρσςτυφχψω',
  'ΆΈΉΊΌΎΏάέήίόύώϊϋΐΰΪΫ', ' .,-&\'!?#@+:/()·',
].join('');

// id: name used by the site · files: subset files that together cover CHARS
const FONTS = [
  { id: 'inter-tight', label: 'Inter Tight ExtraBold', pkg: '@fontsource/inter-tight', weight: 800 },
  { id: 'comfortaa', label: 'Comfortaa Bold', pkg: '@fontsource/comfortaa', weight: 700 },
  { id: 'literata', label: 'Literata Bold', pkg: '@fontsource/literata', weight: 700 },
];

const load = file => {
  const b = fs.readFileSync(file);
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const round = n => Math.round(n);

for (const def of FONTS) {
  const dir = path.join(ROOT, 'node_modules', def.pkg, 'files');
  const name = def.pkg.split('/')[1];
  const subsets = ['latin', 'latin-ext', 'greek', 'greek-ext']
    .map(s => path.join(dir, `${name}-${s}-${def.weight}-normal.woff`))
    .filter(f => fs.existsSync(f))
    .map(load);
  const first = subsets[0];
  const glyphs = {};
  let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
  const missing = [];
  for (const ch of CHARS) {
    const font = subsets.find(f => f.hasChar(ch));
    if (!font) { missing.push(ch); continue; }
    const g = font.charToGlyph(ch);
    const o = [];
    for (const c of g.path.commands) {
      // Three.js wants: m x y · l x y · q endX endY cpX cpY · b endX endY cp1X cp1Y cp2X cp2Y
      if (c.type === 'M') o.push('m', round(c.x), round(c.y));
      else if (c.type === 'L') o.push('l', round(c.x), round(c.y));
      else if (c.type === 'Q') o.push('q', round(c.x), round(c.y), round(c.x1), round(c.y1));
      else if (c.type === 'C') o.push('b', round(c.x), round(c.y), round(c.x1), round(c.y1), round(c.x2), round(c.y2));
    }
    const bb = g.getBoundingBox();
    if (o.length) { xMin = Math.min(xMin, bb.x1); yMin = Math.min(yMin, bb.y1); xMax = Math.max(xMax, bb.x2); yMax = Math.max(yMax, bb.y2); }
    glyphs[ch] = { ha: round(g.advanceWidth), x_min: round(bb.x1 || 0), x_max: round(bb.x2 || 0), o: o.join(' ') };
  }
  const post = first.tables.post || {};
  const json = {
    glyphs,
    familyName: def.label,
    ascender: first.ascender, descender: first.descender,
    underlinePosition: post.underlinePosition ?? -150,
    underlineThickness: post.underlineThickness ?? 50,
    boundingBox: { xMin: round(xMin), yMin: round(yMin), xMax: round(xMax), yMax: round(yMax) },
    resolution: first.unitsPerEm,
    original_font_information: { format: 0, fontFamily: def.label, licence: 'SIL Open Font License 1.1' },
    cssFontWeight: String(def.weight), cssFontStyle: 'normal',
  };
  const file = path.join(OUT, `${def.id}.json`);
  fs.writeFileSync(file, JSON.stringify(json));
  console.log(`${def.id}: ${Object.keys(glyphs).length} glyphs, ${(fs.statSync(file).size / 1024).toFixed(0)} KB${missing.length ? `, missing: ${missing.join('')}` : ''}`);
}
