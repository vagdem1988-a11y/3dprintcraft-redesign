// Product pages and the NFC page: photo gallery, Photos/3D tabs, colour swatches,
// and a lazily-loaded 3D viewer (Three.js downloads only when the viewer comes near the screen).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Gallery ---------- */
$$('[data-gallery]').forEach(g => {
  const main = $('[data-gallery-main]', g);
  const thumbs = $$('[data-thumb]', g);
  thumbs.forEach(t => t.addEventListener('click', () => {
    thumbs.forEach(x => x.setAttribute('aria-current', String(x === t)));
    main.src = t.dataset.full; main.srcset = t.dataset.srcset; main.alt = t.dataset.alt;
  }));
});

/* ---------- Photos / 3D tabs (proper ARIA tabs, arrow-key navigation) ---------- */
$$('[role="tablist"]').forEach(list => {
  const tabs = $$('[role="tab"]', list);
  const select = tab => {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      t.classList.toggle('is-active', on);
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (tab.dataset.tab === '3d') startViewers();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length]; next.focus(); select(next);
    });
  });
});

/* ---------- 3D viewers ---------- */
const webgl = document.documentElement.classList.contains('webgl');
const viewers = new Map();
async function mount(root) {
  if (viewers.has(root)) return viewers.get(root);
  const status = $('.viewer-status', root);
  if (!webgl) { if (status) status.textContent = 'Η 3D προβολή δεν υποστηρίζεται σε αυτή τη συσκευή. Δες τις φωτογραφίες ή το σχέδιο στο Στούντιο σχεδίασης.'; return null; }
  const promise = import('../three/viewer.js').then(async ({ ProductViewer, attachViewerControls }) => {
    const v = new ProductViewer(root, { model: root.dataset.viewer, options: JSON.parse(root.dataset.options || '{}') });
    await v.init();
    attachViewerControls(root, v);
    return v;
  }).catch(err => { console.warn('viewer failed', err); if (status) status.textContent = 'Η 3D προβολή δεν φόρτωσε. Οι φωτογραφίες και η περιγραφή είναι πλήρεις.'; return null; });
  viewers.set(root, promise);
  return promise;
}
function startViewers() { $$('[data-viewer]').forEach(r => { if (!r.closest('[hidden]')) mount(r); }); }
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.closest('[hidden]')) { mount(e.target); io.unobserve(e.target); } }), { rootMargin: '200px' });
  $$('[data-viewer]').forEach(r => io.observe(r));
}

/* ---------- Colour swatches recolour the model and fill the form field ---------- */
$$('[data-swatches]').forEach(group => {
  const role = group.dataset.role || 'base';
  const out = $('[data-swatch-name]', group.closest('fieldset') || group);
  const input = $('input[type="hidden"]', group.closest('fieldset') || group);
  const btns = $$('[data-colour]', group);
  btns.forEach(b => b.addEventListener('click', async () => {
    btns.forEach(x => x.setAttribute('aria-checked', String(x === b)));
    if (out) out.textContent = b.dataset.name;
    if (input) input.value = b.dataset.colour;
    const root = $('[data-viewer]');
    if (root && viewers.has(root)) (await viewers.get(root))?.recolour(role, b.dataset.colour);
  }));
  // Radio-group keyboard behaviour: arrows move the selection.
  group.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement);
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (i < 0 || !d) return;
    e.preventDefault(); const n = btns[(i + d + btns.length) % btns.length]; n.focus(); n.click();
  });
});
