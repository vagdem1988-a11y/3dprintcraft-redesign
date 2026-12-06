// Homepage entry. The page is complete and readable before this runs; the 3D world is an
// enhancement, loaded after first paint and only where WebGL works.
const html = document.documentElement;
const saveData = navigator.connection?.saveData;

function fail(err) {
  console.warn('3D world unavailable, showing the static version:', err);
  html.classList.remove('webgl');
  html.classList.add('no-world');
  document.querySelector('[data-world]')?.remove();
}

if (html.classList.contains('webgl') && !saveData) {
  const start = () => import('../home/world.js')
    .then(m => m.startWorld())
    .then(() => html.classList.add('has-world'))
    .catch(fail);
  // Wait for the browser to be idle so the headline paints first (it is the LCP element).
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
  else setTimeout(start, 400);
} else {
  fail(saveData ? 'data saver is on' : 'no WebGL');
}
