// THE LOOP BETWEEN THE TWO SIDES.
//
// Scroll past the footer of the consumer homepage and the business homepage carries on below it;
// scroll past the business homepage's footer and the consumer collection carries on below that.
// (Owner's choice, 7 Dec 2026: "Business continues below".)
//
// How it works:
//  1. Near the footer, fetch the other page once and append the parts we want after the footer.
//     Their links and images are rewritten to absolute addresses first, because they were written
//     relative to the other page's folder.
//  2. While the appended part fills the middle of the screen, the address bar shows the other
//     page's address (history.replaceState: no new history entry, so Back still leaves the site
//     section as before). Reloading there simply opens that page.
//  3. Changing the address also changes what relative links on THIS page resolve against
//     ("./shop.html" would become "/business/shop.html"). So while it is changed, a <base> element
//     pins resolution to the original address, and is removed again on the way back.
import { reducedMotion } from './env.js';
import { startDirections } from './directions.js';

const ROUTES = {
  // Consumer homepage → business homepage.
  home: {
    url: 'business/index.html',
    shownAs: 'business/',
    label: 'Για επιχειρήσεις',
    pick: doc => [...doc.querySelectorAll('main > *'), doc.querySelector('footer.site-footer')],
    end: () => `<section class="continuation__end section section--dark"><div class="container stack">
      <p class="eyebrow">Ο κύκλος κλείνει</p>
      <h2 class="h2">Και πάλι από την αρχή, για ιδιώτες.</h2>
      <div class="btn-row"><a class="btn btn--primary" href="#top">Στην αρχή <span aria-hidden="true">↑</span></a></div>
    </div></section>`,
  },
  // Business homepage → the consumer collection.
  business: {
    url: '../index.html',
    shownAs: '../',
    label: 'Για ιδιώτες',
    pick: doc => {
      const section = document.createElement('section');
      section.className = 'section continuation__collection';
      const box = document.createElement('div');
      box.className = 'container stack';
      box.innerHTML = '<p class="eyebrow">Για ιδιώτες</p><h2 class="h2" style="max-width:16ch">Μικρά αντικείμενα. Ένα σύμπαν επιλογών.</h2>';
      const cards = doc.querySelector('.rail');
      if (cards) box.append(cards);
      section.append(box);
      return [section, doc.querySelector('footer.site-footer')];
    },
    end: abs => `<section class="continuation__end section section--dark"><div class="container stack">
      <p class="eyebrow">Ο κύκλος κλείνει</p>
      <h2 class="h2">Η πλήρης εμπειρία για ιδιώτες.</h2>
      <div class="btn-row"><a class="btn btn--primary" href="${abs('../index.html')}">Στην αρχική για ιδιώτες <span aria-hidden="true">→</span></a></div>
    </div></section>`,
  },
};

const URL_ATTRS = [['href', 'a, link, area'], ['src', 'img, source, script, iframe'], ['action', 'form']];

// Rewrite every link and image in `root` from relative-to-`from` into absolute addresses.
function rebase(root, from) {
  for (const [attr, sel] of URL_ATTRS) {
    root.querySelectorAll(`${sel}[${attr}]`).forEach(n => {
      const v = n.getAttribute(attr);
      if (!v || v.startsWith('#') || /^[a-z]+:/i.test(v)) return; // in-page anchors and full URLs stay
      n.setAttribute(attr, new URL(v, from).href);
    });
  }
  root.querySelectorAll('[srcset]').forEach(n => {
    n.setAttribute('srcset', n.getAttribute('srcset').split(',').map(part => {
      const [u, ...rest] = part.trim().split(/\s+/);
      return [new URL(u, from).href, ...rest].join(' ');
    }).join(', '));
  });
}

export function startContinuation({ bindForm = () => {} } = {}) {
  const route = ROUTES[document.body.dataset.continue];
  const footer = document.querySelector('footer.site-footer');
  if (!route || !footer || !('IntersectionObserver' in window) || !window.fetch) return;

  const original = location.href.split('#')[0];
  const originalTitle = document.title;
  const target = new URL(route.url, original);
  const shownAs = new URL(route.shownAs, original).href;
  let region = null, otherTitle = '', switched = false, base = null;

  // Swap the address bar (and the header's audience switch) when crossing into or out of the region.
  const audience = [...document.querySelectorAll('.audience__seg a')];
  function switchTo(other) {
    if (other === switched) return;
    switched = other;
    if (other) {
      base = document.createElement('base');
      base.href = original;
      document.head.prepend(base);
      history.replaceState(history.state, '', shownAs);
      if (otherTitle) document.title = otherTitle;
    } else {
      history.replaceState(history.state, '', original);
      base?.remove(); base = null;
      document.title = originalTitle;
    }
    // The two links swap which one is marked current (this runs only on an actual change).
    audience.forEach(a => (a.hasAttribute('aria-current') ? a.removeAttribute('aria-current') : a.setAttribute('aria-current', 'page')));
  }
  let ticking = false;
  const check = () => {
    ticking = false;
    if (region) switchTo(region.getBoundingClientRect().top < innerHeight * 0.5);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });

  // In-page links while the address is swapped: a link back into the original page restores the
  // address first, so the browser's own jump (and the #hash) works as usual; a link to a part of
  // the appended region scrolls there without leaving the page.
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || !switched) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    if (region?.contains(el)) {
      e.preventDefault();
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
    } else switchTo(false);
  }, true);

  async function load() {
    const res = await fetch(target, { credentials: 'same-origin' });
    if (!res.ok) return;
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    otherTitle = doc.title;
    rebase(doc, target);
    const parts = route.pick(doc).filter(Boolean);
    if (!parts.length) return;
    // One heading level 1 per page: the appended page's <h1> becomes an <h2> that looks the same.
    parts.forEach(p => p.querySelectorAll?.('h1').forEach(h => {
      const h2 = document.createElement('h2');
      h2.className = h.className || 'h1';
      h2.innerHTML = h.innerHTML;
      for (const { name, value } of h.attributes) if (name !== 'class') h2.setAttribute(name, value);
      h.replaceWith(h2);
    }));
    region = document.createElement('div');
    region.className = 'continuation';
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', route.label);
    region.innerHTML = `<div class="continuation__bridge"><div class="container"><p class="eyebrow">Συνέχεια</p><p class="continuation__label">${route.label} <span aria-hidden="true">↓</span></p></div></div>`;
    parts.forEach(p => region.append(document.importNode(p, true)));
    region.insertAdjacentHTML('beforeend', route.end(u => new URL(u, original).href));
    footer.after(region);
    region.querySelectorAll('[data-demo-form]').forEach(bindForm);
    startDirections(region); // the business directions' pinned index, if this route carries them
    region.querySelectorAll('.reveal, .reveal-mask').forEach(n => n.classList.add('is-in'));
  }

  // Start fetching a little before the footer comes into view, once.
  const io = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    io.disconnect();
    load().catch(() => {}); // offline or blocked: the page simply ends at its footer, as before
  }, { rootMargin: '0px 0px 1200px 0px' });
  io.observe(footer);
}
