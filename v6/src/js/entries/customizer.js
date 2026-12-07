// Στούντιο σχεδίασης — deterministic personalisation.
//
// "Deterministic" means: the same choices always produce exactly the same preview, because
// the preview is computed from the choices by code (fonts → outlines → extrusion), with no
// AI and no randomness. The full configuration lives in the page address, so a link
// reproduces a design exactly, and it is what gets sent with the quote request.
//
// What it does NOT do (and says so on the page): it does not produce STL/3MF files, does not
// check printability, and does not place an order. The studio checks every request by hand.
import { addToList } from '../site.js';
import catalogue from '../../../data/products.json';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const TEMPLATES = {
  keychain: { name: 'Μπρελόκ με όνομα', slug: 'personalized-keychain', roles: ['base', 'letters'], subline: false, max: 12, defaults: { text: 'ΜΑΡΙΑ', base: 'black', letters: 'lilac' } },
  crest: { name: 'Πολυεπίπεδο έμβλημα', slug: 'layered-crest', roles: ['base', 'accent', 'letters'], subline: true, max: 4, defaults: { text: 'Κ·Μ', subline: 'EST. 2026', base: 'graphite', accent: 'cobalt', letters: 'stone' } },
  desk: { name: 'Επιτραπέζια πινακίδα Orbit', slug: 'orbit-desk-sign', roles: ['base', 'accent', 'letters'], subline: true, max: 14, defaults: { text: 'ΕΛΕΝΗ', subline: 'STUDIO', base: 'stone', accent: 'cobalt', letters: 'graphite' } },
  arch: { name: 'Αψίδα με όνομα', slug: 'architectural-arch', roles: ['base', 'accent', 'letters'], subline: true, max: 12, defaults: { text: 'ΣΠΙΤΙ', subline: 'EST. 2026', base: 'graphite', accent: 'sand', letters: 'stone' } },
};
const SIZES = { s: { label: 'Μικρό', scale: 0.85 }, m: { label: 'Μεσαίο', scale: 1 }, l: { label: 'Μεγάλο', scale: 1.2 } };
const FONT_LABELS = { 'inter-tight': 'Geometric', comfortaa: 'Rounded', literata: 'Serif' };
const ROLE_LABELS = { base: 'Βάση', accent: 'Δεύτερη στρώση', letters: 'Γράμματα' };
const colourName = id => catalogue.colours.find(c => c.id === id)?.name || id;
const validColour = id => catalogue.colours.some(c => c.id === id);

/* ---------- State, seeded from the address ---------- */
function fromUrl() {
  const q = new URLSearchParams(location.search);
  const template = TEMPLATES[q.get('t')] ? q.get('t') : 'keychain';
  const T = TEMPLATES[template];
  const s = { template, font: FONT_LABELS[q.get('font')] ? q.get('font') : 'inter-tight', size: SIZES[q.get('size')] ? q.get('size') : 'm', ...T.defaults };
  if (q.has('text')) s.text = q.get('text').slice(0, T.max);
  if (q.has('sub') && T.subline) s.subline = q.get('sub').slice(0, 18);
  ['base', 'accent', 'letters'].forEach(r => { if (validColour(q.get(r))) s[r] = q.get(r); });
  return s;
}
let state = fromUrl();
const T = () => TEMPLATES[state.template];

function toUrl() {
  const q = new URLSearchParams({ t: state.template, text: state.text, font: state.font, size: state.size });
  if (T().subline && state.subline) q.set('sub', state.subline);
  T().roles.forEach(r => q.set(r, state[r]));
  history.replaceState(null, '', `${location.pathname}?${q}`);
  return `${location.origin}${location.pathname}?${q}`;
}
/** A short human-readable code for the configuration; identical choices → identical code. */
const configCode = () => [state.template.toUpperCase(), state.font, state.size.toUpperCase(), ...T().roles.map(r => state[r])].join(' · ');

/* ---------- Controls ---------- */
const textIn = $('[data-studio-text]');
const subIn = $('[data-studio-sub]');
const subField = $('[data-sub-field]');
const textCount = $('[data-text-count]');
const textError = $('[data-text-error]');

function radioGroup(sel, key, after) {
  const btns = $$(sel);
  const sync = () => btns.forEach(b => b.setAttribute('aria-checked', String(b.dataset.value === state[key])));
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { state[key] = b.dataset.value; sync(); after?.(); });
    b.addEventListener('keydown', e => {
      const d = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0;
      if (!d) return; e.preventDefault(); const n = btns[(i + d + btns.length) % btns.length]; n.focus(); n.click();
    });
  });
  return sync;
}
const syncTemplate = radioGroup('[data-template]', 'template', () => {
  const keepText = state.text;
  state = { ...state, ...TEMPLATES[state.template].defaults };
  if (keepText && keepText.length <= T().max) state.text = keepText;
  syncAll(); rebuild();
});
const syncFont = radioGroup('[data-font]', 'font', () => { syncAll(); rebuild(); });
const syncSize = radioGroup('[data-size]', 'size', () => { syncAll(); rebuild(); });

$$('[data-colour-group]').forEach(group => {
  const role = group.dataset.colourGroup;
  group.addEventListener('click', e => {
    const b = e.target.closest('[data-colour]'); if (!b) return;
    state[role] = b.dataset.colour; syncAll();
    viewer?.recolour(role, state[role]);
    renderFallback();
  });
});

let textTimer;
textIn?.addEventListener('input', () => {
  state.text = textIn.value.slice(0, T().max);
  updateCount();
  clearTimeout(textTimer); textTimer = setTimeout(rebuild, 220);
});
subIn?.addEventListener('input', () => { state.subline = subIn.value.slice(0, 18); clearTimeout(textTimer); textTimer = setTimeout(rebuild, 220); });

function updateCount() { if (textCount) textCount.textContent = `${[...state.text].length} / ${T().max}`; }

function syncAll() {
  syncTemplate(); syncFont(); syncSize();
  if (textIn) { textIn.maxLength = T().max; if (textIn.value !== state.text) textIn.value = state.text; }
  if (subField) subField.hidden = !T().subline;
  if (subIn && subIn.value !== (state.subline || '')) subIn.value = state.subline || '';
  $$('[data-colour-group]').forEach(g => {
    const role = g.dataset.colourGroup;
    g.closest('fieldset').hidden = !T().roles.includes(role);
    $$('[data-colour]', g).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.colour === state[role])));
    const out = g.closest('fieldset').querySelector('output'); if (out) out.textContent = colourName(state[role]);
  });
  updateCount();
  renderSummary();
}

/* ---------- Summary ---------- */
let lastSize = null, lastRejected = '';
function summaryLines() {
  const lines = [
    `Σχέδιο: ${T().name}`,
    `Κείμενο: ${state.text || '—'}`,
    ...(T().subline && state.subline ? [`Δεύτερη γραμμή: ${state.subline}`] : []),
    `Γραμματοσειρά: ${FONT_LABELS[state.font]}`,
    `Μέγεθος: ${SIZES[state.size].label}${lastSize ? ` (περίπου ${lastSize.w} × ${lastSize.h} mm)` : ''}`,
    ...T().roles.map(r => `${ROLE_LABELS[r]}: ${colourName(state[r])}`),
    `Κωδικός: ${configCode()}`,
  ];
  return lines;
}
function renderSummary() {
  const dl = $('[data-summary]');
  if (!dl) return;
  dl.replaceChildren(...summaryLines().flatMap(l => {
    const [k, ...v] = l.split(': ');
    return [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v.join(': ') })];
  }));
  const dims = $('[data-dims]');
  if (dims) dims.textContent = lastSize ? `≈ ${lastSize.w} × ${lastSize.h} mm` : '';
  if (textError) textError.textContent = lastRejected ? `Αυτοί οι χαρακτήρες δεν τυπώνονται με αυτή τη γραμματοσειρά και παραλείπονται: ${lastRejected}` : '';
  toUrl();
}

/* ---------- Preview: 3D, or a flat 2D preview without WebGL ---------- */
let viewer = null;
const stage = $('[data-studio-viewer]');
const fallback = $('[data-studio-fallback]');
function renderFallback() {
  if (!fallback || viewer) return;
  fallback.hidden = false;
  const hex = id => catalogue.colours.find(c => c.id === id)?.hex;
  fallback.style.setProperty('--fb-base', hex(state.base));
  fallback.style.setProperty('--fb-letters', hex(state.letters));
  const name = fallback.querySelector('[data-fb-text]');
  name.textContent = state.text || ' ';
  name.style.fontFamily = { 'inter-tight': "'Inter Tight', sans-serif", comfortaa: "'Comfortaa', sans-serif", literata: "'Literata', serif" }[state.font];
}
async function rebuild() {
  syncAll();
  if (!viewer) { renderFallback(); return; }
  const opts = { ...state, scale: SIZES[state.size].scale };
  await viewer.setModel(state.template, opts);
}

async function start() {
  syncAll();
  if (!document.documentElement.classList.contains('webgl') || !stage) { renderFallback(); stage?.remove(); return; }
  try {
    const { ProductViewer, attachViewerControls } = await import('../three/viewer.js');
    viewer = new ProductViewer(stage, {
      model: state.template, options: { ...state, scale: SIZES[state.size].scale }, autoRotate: true,
      onBuilt: m => { lastSize = m.sizeMm; lastRejected = m.rejected || ''; renderSummary(); },
    });
    await viewer.init();
    attachViewerControls(stage, viewer);
    fallback?.setAttribute('hidden', '');
  } catch (err) {
    console.warn('Studio 3D unavailable', err);
    viewer = null; stage.remove(); renderFallback();
  }
}
start();

/* ---------- Reset ---------- */
$('[data-studio-reset]')?.addEventListener('click', () => {
  // Back to the studio's starting design (what an empty address opens), not just this template's defaults.
  state = { template: 'keychain', font: 'inter-tight', size: 'm', ...TEMPLATES.keychain.defaults };
  syncAll(); rebuild();
  $('[data-studio-status]').textContent = 'Οι επιλογές επανήλθαν στις αρχικές.';
});

/* ---------- Confirm before sending ---------- */
const dialog = $('[data-confirm]');
const agree = $('[data-confirm-agree]');
const go = $('[data-confirm-send]');
const addBtn = $('[data-confirm-add]');
$('[data-studio-request]')?.addEventListener('click', () => {
  if (!state.text.trim()) { textError.textContent = 'Γράψε πρώτα το κείμενο που θέλεις να τυπωθεί.'; textIn.focus(); return; }
  const list = $('[data-confirm-list]');
  list.replaceChildren(...summaryLines().map(l => Object.assign(document.createElement('li'), { textContent: l })));
  agree.checked = false; go.setAttribute('aria-disabled', 'true'); addBtn.disabled = true;
  dialog.showModal();
});
agree?.addEventListener('change', () => { go.setAttribute('aria-disabled', String(!agree.checked)); addBtn.disabled = !agree.checked; });
const store = () => {
  const lines = [...summaryLines(), `Σύνδεσμος σχεδίου: ${toUrl()}`];
  try { sessionStorage.setItem('3dpc-v6-custom', JSON.stringify({ lines, state })); } catch { /* storage off */ }
  return lines;
};
go?.addEventListener('click', e => { if (!agree.checked) { e.preventDefault(); return; } store(); });
addBtn?.addEventListener('click', () => {
  store();
  addToList({ slug: T().slug, name: `${T().name} — «${state.text}»`, colour: state.base, config: configCode(), configLabel: configCode(), qty: 1 });
  dialog.close();
  $('[data-studio-status]').textContent = 'Το σχέδιο προστέθηκε στη λίστα αιτήματος.';
});
$$('[data-confirm-close]').forEach(b => b.addEventListener('click', () => dialog.close()));
