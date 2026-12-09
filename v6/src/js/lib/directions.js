// Business directions (business/index.html, #solutions): the index stays pinned while the
// directions scroll past. Whichever direction is nearest the middle of the screen is the
// current one: highlighted in the index, named in the phone strip, filling the progress bar.
//
// Works without this script: every direction is a plain <article> in reading order, and the
// index is ordinary in-page links. The script only adds the highlight and the dimming.
//
// Called again on the business sections that the footer loop appends under the consumer
// homepage (src/js/lib/continuation.js), so it takes a root.

// Car parts (direction 04): ONE part in 3D that turns as the page scrolls, chips switch the part,
// and the real print sits in a corner chip. Owner's choice B, 9 Dec 2026. Three.js loads only
// when the section nears the screen; without WebGL the photos alone are shown (CSS, .webgl).
function startParts(box) {
  if (box.dataset.live) return;
  box.dataset.live = '1';
  const stage = box.querySelector('[data-parts-viewer]');
  const chips = [...box.querySelectorAll('[data-part]')];
  const caption = box.querySelector('[data-part-caption]');
  const photoCaption = box.querySelector('[data-part-photo-caption]');
  let viewer = null, current = chips.find(c => c.getAttribute('aria-pressed') === 'true')?.dataset.part || 'shift-knob';

  const show = id => {
    current = id;
    chips.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.part === id)));
    box.querySelectorAll('[data-part-photo]').forEach(p => { p.hidden = p.dataset.partPhoto !== id; });
    const chip = chips.find(c => c.dataset.part === id);
    if (caption && chip) caption.textContent = chip.dataset.caption;
    if (photoCaption && chip) photoCaption.textContent = chip.dataset.photoCaption;
    viewer?.setModel(id);
  };
  chips.forEach(c => c.addEventListener('click', () => show(c.dataset.part)));

  if (!document.documentElement.classList.contains('webgl') || !stage) return;
  const mount = () => import('../three/viewer.js').then(async ({ ProductViewer }) => {
    viewer = new ProductViewer(stage, { model: current, autoRotate: false });
    await viewer.init();
    stage.querySelector('.viewer-status')?.remove();
    // Scroll turns the part: every pixel scrolled adds a little yaw. Dragging still works on top.
    let lastY = scrollY;
    addEventListener('scroll', () => { viewer.targetYaw += (scrollY - lastY) * 0.006; lastY = scrollY; }, { passive: true });
  }).catch(err => { console.warn('parts viewer failed', err); stage.classList.add('is-failed'); });
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); mount(); } }, { rootMargin: '300px' });
  io.observe(box);
}

export function startDirections(root = document) {
  root.querySelectorAll('[data-directions]').forEach(box => {
    if (box.dataset.live) return;
    box.dataset.live = '1';
    const items = [...box.querySelectorAll('.direction')];
    const links = [...box.querySelectorAll('.directions__index a')];
    const num = box.querySelector('[data-dir-num]');
    const name = box.querySelector('[data-dir-name]');
    const bar = box.querySelector('.directions__bar');
    if (!items.length) return;
    box.classList.add('is-live');

    let current = -1, queued = false;
    const update = () => {
      queued = false;
      const mid = innerHeight / 2;
      let best = 0, bestGap = Infinity;
      items.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const gap = Math.abs((r.top + r.bottom) / 2 - mid);
        if (gap < bestGap) { bestGap = gap; best = i; }
      });
      if (best === current) return;
      current = best;
      items.forEach((el, i) => el.classList.toggle('is-active', i === best));
      links.forEach((a, i) => (i === best ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      if (num) num.textContent = String(best + 1).padStart(2, '0');
      if (name && links[best]) name.textContent = links[best].lastChild.textContent.trim();
      if (bar) bar.style.setProperty('--p', (best + 1) / items.length);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    update();
  });

  root.querySelectorAll('[data-parts]').forEach(startParts);

  // "Ζήτησε ανταλλακτικό →" and friends: pick the matching subject in the contact form.
  root.querySelectorAll('a[data-interest]').forEach(a => a.addEventListener('click', () => {
    const select = a.closest('main, .continuation, body')?.querySelector('select[name="interest"]');
    if (select && [...select.options].some(o => o.value === a.dataset.interest)) select.value = a.dataset.interest;
  }));
}
