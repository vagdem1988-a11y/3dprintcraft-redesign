// Small shared helpers: where the site root is, and what the visitor's device prefers.

// Every page writes its own relative path to the site root into <html data-root="…">
// at build time ("./" at the top level, "../" one folder down). Building URLs from that,
// resolved against the current document, keeps every link and fetch on this origin —
// unlike V5, which derived the root from location.pathname and could be steered to
// another host by a crafted "//host/…" path.
export const ROOT = document.documentElement.dataset.root || './';

export function siteUrl(path) {
  const url = new URL(ROOT + path.replace(/^\/+/, ''), document.baseURI);
  if (url.origin !== location.origin && location.protocol !== 'file:') throw new Error('Refusing off-site URL');
  return url;
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
export const isDesktop = () => matchMedia('(min-width: 960px)').matches;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Maps v from [a,b] onto [0,1], clamped. The workhorse of the scroll choreography. */
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = t => t * t * (3 - 2 * t);
