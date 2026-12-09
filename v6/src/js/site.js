// Everything every page needs, with no 3D: navigation, progress bar, reveals, the request list,
// shop filters and the contact-page summary. Loaded on every page; ~6 KB minified.
import { siteUrl, reducedMotion } from './lib/env.js';
import { startFaviconSpin } from './lib/favicon-spin.js';
import { startContinuation } from './lib/continuation.js';
import { startDirections } from './lib/directions.js';
import catalogue from '../../data/products.json';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const colourName = id => catalogue.colours.find(c => c.id === id)?.name || id;

/* ---------- Mobile navigation ---------- */
const toggle = $('[data-menu-toggle]');
const mobileNav = $('[data-mobile-nav]');
if (toggle && mobileNav) {
  const set = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Κλείσιμο μενού' : 'Άνοιγμα μενού');
    mobileNav.hidden = !open;
    if (open) mobileNav.querySelector('a')?.focus();
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mobileNav.hidden) { set(false); toggle.focus(); } });
  mobileNav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  matchMedia('(min-width: 1320px)').addEventListener('change', e => { if (e.matches) set(false); }); // = CSS nav breakpoint
}

/* ---------- Scroll progress ---------- */
const bar = $('[data-scroll-progress]');
if (bar) {
  let queued = false;
  const update = () => { queued = false; const max = document.documentElement.scrollHeight - innerHeight; bar.style.setProperty('--progress', max > 0 ? (scrollY / max).toFixed(4) : 0); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* ---------- Reveals: content is visible by default; JS only adds the entrance ---------- */
const reveals = $$('.reveal, .reveal-mask');
if (reveals.length && 'IntersectionObserver' in window && !reducedMotion()) {
  const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
  reveals.forEach(r => io.observe(r));
} else reveals.forEach(r => r.classList.add('is-in'));

/* =====================================================================
   Request list — the "cart". Nothing is charged or sent from here:
   the list goes to the contact form, and the studio replies with a quote.
   ===================================================================== */
const KEY = '3dpc-v6-request-list';
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
let list = read();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage disabled: list lives for this page only */ } render(); };
const count = () => list.reduce((n, i) => n + i.qty, 0);

export function addToList(item) {
  const key = [item.slug, item.colour || '', item.config || ''].join('|');
  const found = list.find(i => i.key === key);
  if (found) found.qty = Math.min(99, found.qty + item.qty);
  else list.push({ ...item, key, qty: Math.max(1, Math.min(99, item.qty || 1)) });
  save();
}

const drawer = $('[data-drawer]');
const overlay = $('[data-drawer-overlay]');
let lastFocus = null;
function openDrawer() {
  if (!drawer) return;
  lastFocus = document.activeElement;
  drawer.classList.add('is-open'); overlay?.classList.add('is-open');
  drawer.removeAttribute('inert'); drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('drawer-open');
  drawer.querySelector('[data-drawer-close]')?.focus();
}
function closeDrawer() {
  if (!drawer?.classList.contains('is-open')) return;
  drawer.classList.remove('is-open'); overlay?.classList.remove('is-open');
  drawer.setAttribute('inert', ''); drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('drawer-open');
  lastFocus?.focus?.();
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-drawer-open]')) { e.preventDefault(); openDrawer(); }
  if (e.target.closest('[data-drawer-close]') || e.target === overlay) closeDrawer();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeDrawer();
  if (e.key === 'Tab' && drawer?.classList.contains('is-open')) { // keep focus inside the open drawer
    const f = $$('a[href], button:not([disabled]), input', drawer);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});

function render() {
  const n = count();
  $$('[data-list-count]').forEach(c => { c.textContent = n; c.dataset.empty = String(n === 0); });
  // The button shows only a basket, so its spoken label names the list as well as the count.
  $$('[data-list-label]').forEach(l => { l.textContent = `Λίστα αιτήματος, ${n === 1 ? '1 αντικείμενο' : `${n} αντικείμενα`}`; });
  const box = $('[data-drawer-items]');
  if (!box) return;
  const send = $('[data-drawer-send]');
  send?.setAttribute('aria-disabled', String(n === 0));
  if (!list.length) {
    box.replaceChildren(el('p', { className: 'empty-state', textContent: 'Η λίστα σου είναι άδεια. Πρόσθεσε προϊόντα από το κατάστημα ή ένα σχέδιο από το Στούντιο σχεδίασης.' }));
    return;
  }
  box.replaceChildren(...list.map(item => {
    const qtyInput = el('input', { type: 'number', min: 1, max: 99, value: item.qty, inputMode: 'numeric' });
    qtyInput.setAttribute('aria-label', `Ποσότητα για ${item.name}`);
    qtyInput.addEventListener('change', () => { item.qty = Math.max(1, Math.min(99, parseInt(qtyInput.value, 10) || 1)); save(); });
    const step = d => el('button', { type: 'button', textContent: d > 0 ? '+' : '−', onclick: () => { item.qty += d; if (item.qty < 1) list = list.filter(i => i !== item); save(); } });
    const minus = step(-1); minus.setAttribute('aria-label', `Μείωση ποσότητας για ${item.name}`);
    const plus = step(1); plus.setAttribute('aria-label', `Αύξηση ποσότητας για ${item.name}`);
    const img = el('img', { src: item.img || siteUrl('assets/img/logo-badge-96.webp').href, alt: '', width: 64, height: 64, loading: 'lazy' });
    const details = [item.colour ? `Χρώμα: ${colourName(item.colour)}` : '', item.configLabel || ''].filter(Boolean).join(' · ');
    return el('div', { className: 'drawer-line' }, img,
      el('div', {},
        el('h3', { textContent: item.name }),
        details ? el('p', { textContent: details }) : null,
        el('div', { className: 'line-actions' },
          el('div', { className: 'qty' }, minus, qtyInput, plus),
          el('button', { type: 'button', className: 'remove', textContent: 'Αφαίρεση', onclick: () => { list = list.filter(i => i !== item); save(); } }))));
  }));
}
render();
addEventListener('storage', e => { if (e.key === KEY) { list = read(); render(); } });

/* ---------- Product page: add to list ---------- */
$$('[data-add-form]').forEach(form => {
  const qty = form.querySelector('[data-qty-input]');
  form.addEventListener('click', e => {
    const b = e.target.closest('[data-qty-step]'); if (!b || !qty) return;
    qty.value = Math.max(1, Math.min(99, (parseInt(qty.value, 10) || 1) + Number(b.dataset.qtyStep)));
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(form);
    addToList({ slug: form.dataset.slug, name: form.dataset.name, img: form.dataset.img, colour: data.get('colour') || '', qty: parseInt(data.get('qty'), 10) || 1 });
    const toast = form.querySelector('[data-added]');
    if (toast) { toast.hidden = false; toast.querySelector('[data-added-text]').textContent = `Προστέθηκε: ${form.dataset.name}${data.get('colour') ? ` · ${colourName(data.get('colour'))}` : ''}.`; }
  });
});

/* ---------- Shop filters (buttons + ?category= so a filtered view can be shared) ---------- */
const filterBtns = $$('[data-filter]');
if (filterBtns.length) {
  const cards = $$('[data-category]');
  const out = $('[data-filter-count]');
  const apply = (cat, push) => {
    const valid = cat === 'all' || filterBtns.some(b => b.dataset.filter === cat);
    if (!valid) cat = 'all';
    filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === cat)));
    let shown = 0;
    cards.forEach(c => { const on = cat === 'all' || c.dataset.category === cat; c.hidden = !on; shown += on; });
    if (out) out.textContent = shown === 1 ? '1 προϊόν' : `${shown} προϊόντα`;
    if (push) { const u = new URL(location.href); cat === 'all' ? u.searchParams.delete('category') : u.searchParams.set('category', cat); history.replaceState(null, '', u); }
  };
  filterBtns.forEach(b => b.addEventListener('click', () => apply(b.dataset.filter, true)));
  apply(new URLSearchParams(location.search).get('category') || 'all', false);
}

/* ---------- Contact page: show what the visitor is asking about ---------- */
const summary = $('[data-request-summary]');
if (summary) {
  const from = new URLSearchParams(location.search).get('from');
  const lines = [];
  let title = '';
  if (from === 'list' && list.length) {
    title = 'Η λίστα σου';
    list.forEach(i => lines.push(`${i.qty} × ${i.name}${i.colour ? ` — ${colourName(i.colour)}` : ''}${i.configLabel ? ` — ${i.configLabel}` : ''}`));
  } else if (from === 'custom-studio') {
    try {
      const c = JSON.parse(sessionStorage.getItem('3dpc-v6-custom') || 'null');
      if (c) { title = 'Το σχέδιό σου από το Στούντιο σχεδίασης'; lines.push(...c.lines); }
    } catch { /* ignore */ }
  }
  if (lines.length) {
    summary.replaceChildren(el('h2', { textContent: title }), el('ul', {}, ...lines.map(l => el('li', { textContent: l }))));
    summary.hidden = false;
    const field = $('[data-request-field]');
    if (field) field.value = `${title}:\n${lines.join('\n')}`;
  }
}

/* ---------- Demo forms: honest local confirmation, nothing leaves the browser ---------- */
const bindDemoForm = form => form.addEventListener('submit', e => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const done = el('div', { className: 'confirmation', role: 'status', tabIndex: -1 },
    el('h2', { className: 'h3', textContent: 'Το αίτημα ετοιμάστηκε — δεν στάλθηκε.' }),
    el('p', { textContent: 'Αυτή είναι έκδοση επίδειξης: δεν υπάρχει ακόμα σύνδεση με email ή server, οπότε τίποτα δεν έφυγε από τον υπολογιστή σου. Στην κανονική έκδοση εδώ θα ερχόταν επιβεβαίωση παραλαβής.' }),
    el('a', { className: 'btn btn--dark', href: siteUrl('index.html').href, textContent: 'Πίσω στην αρχική' }));
  form.replaceWith(done);
  done.focus();
});
$$('[data-demo-form]').forEach(bindDemoForm);

/* ---------- The loop between the two sides: the other homepage carries on below the footer ---------- */
startDirections();
startContinuation({ bindForm: bindDemoForm });

/* ---------- Tab icon: the 3D badge turns once every few seconds ---------- */
startFaviconSpin();
