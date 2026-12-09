// Business directions (business/index.html, #solutions): the index stays pinned while the
// directions scroll past. Whichever direction is nearest the middle of the screen is the
// current one: highlighted in the index, named in the phone strip, filling the progress bar.
//
// Works without this script: every direction is a plain <article> in reading order, and the
// index is ordinary in-page links. The script only adds the highlight and the dimming.
//
// Called again on the business sections that the footer loop appends under the consumer
// homepage (src/js/lib/continuation.js), so it takes a root.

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

  // "Ζήτησε ανταλλακτικό →" and friends: pick the matching subject in the contact form.
  root.querySelectorAll('a[data-interest]').forEach(a => a.addEventListener('click', () => {
    const select = a.closest('main, .continuation, body')?.querySelector('select[name="interest"]');
    if (select && [...select.options].some(o => o.value === a.dataset.interest)) select.value = a.dataset.interest;
  }));
}
