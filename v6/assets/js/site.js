(() => {

  const getSiteRootPath = () => {
    const path = window.location.pathname;
    for (const marker of ['/business/services/', '/business/', '/services/']) {
      const at = path.indexOf(marker);
      if (at >= 0) return path.slice(0, at + 1);
    }
    return path.slice(0, path.lastIndexOf('/') + 1);
  };
  const localPage = name => `${getSiteRootPath()}${name}`;
  const showLocalNotice = (container, title, detail) => {
    if (!container) return;
    const note = document.createElement('div');
    note.className = 'local-confirmation';
    const heading = document.createElement('strong'); heading.textContent = title;
    const copy = document.createElement('p'); copy.textContent = detail;
    note.append(heading, copy); container.prepend(note);
  };

  const CART_KEY = '3dprintcraft_demo_cart_v1';
  const money = n => new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' }).format(n);
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { cart = []; }

  const saveCart = () => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage may be disabled */ }
    renderCart();
  };
  const cartTotal = () => cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartCount = () => cart.reduce((sum, item) => sum + item.qty, 0);

  function renderCart() {
    document.querySelectorAll('[data-cart-count]').forEach(el => el.textContent = cartCount());
    const itemsEl = document.querySelector('[data-cart-items]');
    const totalEl = document.querySelector('[data-cart-total]');
    if (!itemsEl || !totalEl) return;
    totalEl.textContent = money(cartTotal());
    if (!cart.length) {
      itemsEl.innerHTML = '<div class="cart-empty"><div style="font-size:2rem;margin-bottom:12px">＋</div>Το καλάθι σου είναι άδειο.<br><span class="caption">Ανακάλυψε τα προϊόντα του studio.</span></div>';
      return;
    }
    itemsEl.innerHTML = cart.map(item => `
      <div class="cart-line" data-cart-line="${escapeHtml(item.id)}">
        <div><h4>${escapeHtml(item.name)}</h4><p>${escapeHtml(item.details || '3DPrintCraft')}</p>
          <div class="qty-controls"><button type="button" data-qty="-1" data-id="${escapeHtml(item.id)}" aria-label="Μείωση">−</button><span>${item.qty}</span><button type="button" data-qty="1" data-id="${escapeHtml(item.id)}" aria-label="Αύξηση">+</button><button type="button" data-remove="${escapeHtml(item.id)}" style="border:0;width:auto;color:#a33;padding-left:7px">Αφαίρεση</button></div>
        </div><strong>${money(item.price * item.qty)}</strong>
      </div>`).join('');
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function addToCart(product) {
    const id = product.id || `${product.name}-${product.details || ''}`.toLowerCase().replace(/[^a-z0-9α-ω]+/gi, '-');
    const existing = cart.find(item => item.id === id);
    if (existing) existing.qty += product.qty || 1;
    else cart.push({ id, name: product.name, details: product.details || '', price: Number(product.price), qty: product.qty || 1 });
    saveCart();
    openCart();
  }
  function openCart() {
    const drawer = document.querySelector('[data-cart-drawer]');
    const overlay = document.querySelector('[data-cart-overlay]');
    if (!drawer || !overlay) return;
    drawer.classList.add('open'); overlay.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeCart() {
    const drawer = document.querySelector('[data-cart-drawer]');
    const overlay = document.querySelector('[data-cart-overlay]');
    if (!drawer || !overlay) return;
    drawer.classList.remove('open'); overlay.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.addEventListener('click', e => {
    const open = e.target.closest('[data-cart-open]');
    if (open) { e.preventDefault(); openCart(); }
    if (e.target.closest('[data-cart-close]') || e.target.matches('[data-cart-overlay]')) closeCart();
    const add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      addToCart({ id: add.dataset.id, name: add.dataset.name, details: add.dataset.details || '', price: add.dataset.price, qty: 1 });
    }
    const qty = e.target.closest('[data-qty]');
    if (qty) {
      const item = cart.find(x => x.id === qty.dataset.id);
      if (item) { item.qty += Number(qty.dataset.qty); if (item.qty <= 0) cart = cart.filter(x => x.id !== item.id); saveCart(); }
    }
    const remove = e.target.closest('[data-remove]');
    if (remove) { cart = cart.filter(x => x.id !== remove.dataset.remove); saveCart(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCart(); });
  document.querySelectorAll('[data-cart-checkout]').forEach(el => el.addEventListener('click', e => {
    if (!cart.length) { e.preventDefault(); return; }
    try { sessionStorage.setItem('3dpc-cart-request', JSON.stringify({items: cart, total: cartTotal()})); } catch (_) {}
    // The anchor destination is a local contact.html in the current package.
  }));


  // Mobile navigation
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const nav = document.querySelector('[data-nav]');
  if (menuToggle && nav) menuToggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });
  document.querySelectorAll('[data-nav] a').forEach(a => a.addEventListener('click', () => {
    nav?.classList.remove('open'); menuToggle?.setAttribute('aria-expanded', 'false');
  }));

  // Scroll progress and reveal animation
  const progress = document.querySelector('[data-scroll-progress]');
  const updateProgress = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true }); updateProgress();
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: .12 });
    revealEls.forEach(el => observer.observe(el));
  } else revealEls.forEach(el => el.classList.add('is-visible'));

  // Shop category filters
  document.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    document.querySelectorAll('[data-category]').forEach(card => {
      card.classList.toggle('hide', filter !== 'all' && card.dataset.category !== filter);
    });
  }));
  const initialCategory = new URLSearchParams(window.location.search).get('category');
  if (initialCategory && ['personal','home','functional'].includes(initialCategory)) {
    document.querySelectorAll('[data-filter]').forEach(btn => {
      const active = btn.dataset.filter === initialCategory;
      btn.classList.toggle('active', active);
    });
    document.querySelectorAll('[data-category]').forEach(card => card.classList.toggle('hide', card.dataset.category !== initialCategory));
  }

  // Deterministic visual preview only — no STL generation and no direct checkout.
  const nameInput = document.querySelector('[data-name-input]');
  const sublineInput = document.querySelector('[data-subline-input]');
  const previewModel = document.querySelector('[data-preview-model]');
  const fontSelect = document.querySelector('[data-font-select]');
  const scaleSelect = document.querySelector('[data-scale-select]');
  const colorInput = document.querySelector('[data-color-input]');
  const accentInput = document.querySelector('[data-accent-input]');
  const previewStatus = document.querySelector('[data-preview-status]');
  const templateNames = {
    keychain: 'Classic keychain', crest: 'Layered crest',
    orbit: 'Orbit desk sign', arch: 'Architectural arch'
  };
  let selectedTemplate = 'keychain';
  let selectedColor = '#00b1b7';
  let selectedAccent = '#0a2989';
  const getFontCss = () => {
    const value = fontSelect?.value || 'bold';
    return value === 'rounded' ? 'Trebuchet MS, sans-serif' : value === 'serif' ? 'Georgia, serif' : value === 'italic' ? 'Manrope, sans-serif' : 'Manrope, sans-serif';
  };
  const safeText = value => String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const renderModel = () => {
    if (!previewModel || !nameInput) return;
    const name = nameInput.value.trim().slice(0, 18) || 'ΤΟ ΟΝΟΜΑ ΣΟΥ';
    const subline = (sublineInput?.value || '').trim().slice(0, 24);
    previewModel.className = `preview-model model--${selectedTemplate}`;
    previewModel.style.setProperty('--model-color', selectedColor);
    previewModel.style.setProperty('--model-accent', selectedAccent);
    const sub = subline ? `<span class="preview-subline" data-preview-subline>${safeText(subline)}</span>` : '';
    if (selectedTemplate === 'keychain') {
      previewModel.innerHTML = `<span class="model-ring" aria-hidden="true"></span><div class="model-face"><span class="preview-name" data-preview-name>${safeText(name)}</span>${sub}</div>`;
    } else if (selectedTemplate === 'crest') {
      previewModel.innerHTML = `<div class="crest-shell"><div class="crest-core"><span class="crest-mark">✦</span><span class="preview-name" data-preview-name>${safeText(name)}</span>${sub}</div></div>`;
    } else if (selectedTemplate === 'orbit') {
      previewModel.innerHTML = `<span class="preview-name" data-preview-name>${safeText(name)}</span>${sub}<span class="model-label">PERSONAL EDITION</span>`;
    } else {
      previewModel.innerHTML = `<span class="preview-name" data-preview-name>${safeText(name)}</span>${sub}<span class="model-label">CUSTOM OBJECT</span>`;
    }
    previewModel.querySelectorAll('.preview-name').forEach(el => {
      el.style.fontFamily = getFontCss();
      if (fontSelect?.value === 'italic') el.style.fontStyle = 'italic';
      const scale = scaleSelect?.value || 'standard';
      if (scale === 'compact') el.style.transform = 'scale(.84)';
      if (scale === 'wide') el.style.transform = 'scale(1.12)';
    });
    if (previewStatus) previewStatus.textContent = `${templateNames[selectedTemplate]} · ${selectedColor} / ${selectedAccent}`;
  };
  document.querySelectorAll('[data-template-choice]').forEach(btn => btn.addEventListener('click', () => {
    selectedTemplate = btn.dataset.templateChoice;
    document.querySelectorAll('[data-template-choice]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    renderModel();
  }));
  [nameInput, sublineInput, fontSelect, scaleSelect].forEach(el => el?.addEventListener('input', renderModel));
  document.querySelectorAll('[data-color-choice]').forEach(btn => btn.addEventListener('click', () => {
    selectedColor = btn.dataset.colorChoice;
    if (colorInput) colorInput.value = selectedColor;
    document.querySelectorAll('[data-color-choice]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    renderModel();
  }));
  document.querySelectorAll('[data-accent-choice]').forEach(btn => btn.addEventListener('click', () => {
    selectedAccent = btn.dataset.accentChoice;
    if (accentInput) accentInput.value = selectedAccent;
    document.querySelectorAll('[data-accent-choice]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    renderModel();
  }));
  colorInput?.addEventListener('input', () => { selectedColor = colorInput.value; renderModel(); });
  accentInput?.addEventListener('input', () => { selectedAccent = accentInput.value; renderModel(); });
  document.querySelectorAll('[data-preview-quote]').forEach(btn => btn.addEventListener('click', () => {
    const payload = {
      template: templateNames[selectedTemplate],
      name: nameInput?.value?.trim() || 'Δεν ορίστηκε',
      subline: sublineInput?.value?.trim() || '—',
      font: fontSelect?.selectedOptions?.[0]?.textContent || 'Bold geometric',
      scale: scaleSelect?.selectedOptions?.[0]?.textContent || 'Standard',
      primary: selectedColor, accent: selectedAccent
    };
    try { sessionStorage.setItem('3dpc-custom-request', JSON.stringify(payload)); } catch (_) {}
    window.location.href = localPage('contact.html?from=custom-studio');
  }));
  renderModel();
  renderCart();

  // Prototype forms acknowledge locally; no email or backend submission is performed.
  document.querySelectorAll('[data-mail-form]').forEach(form => form.addEventListener('submit', e => {
    e.preventDefault();
    const values = Array.from(new FormData(form).entries()).map(([k,v]) => `${k}: ${v}`).join('\n');
    try { sessionStorage.setItem('3dpc-last-form', values); } catch (_) {}
    form.innerHTML = '<div class="local-confirmation"><strong>Το demo αίτημα συμπληρώθηκε.</strong><p>Δεν έχει σταλεί μήνυμα και δεν έχει αποθηκευτεί σε server. Για πραγματικές υποβολές απαιτείται backend ή υπηρεσία φόρμας.</p><a class="btn btn--primary" href="' + localPage('index.html') + '">Επιστροφή στην αρχική</a></div>';
  }));

  // Show any locally stored cart/customizer context on the contact page.
  const requestSummary = document.querySelector('[data-request-summary]');
  if (requestSummary) {
    let summary = '';
    try {
      const cartRequest = sessionStorage.getItem('3dpc-cart-request');
      const customRequest = sessionStorage.getItem('3dpc-custom-request');
      if (cartRequest) {
        const data = JSON.parse(cartRequest);
        summary = 'Καλάθι: ' + (data.items || []).map(x => `${x.qty} × ${x.name}`).join(' · ') + ` · Σύνολο demo: ${money(data.total || 0)}`;
      } else if (customRequest) {
        const data = JSON.parse(customRequest);
        summary = `Custom Studio: ${data.template} · Κείμενο: ${data.name} · Χρώμα: ${data.primary} · Accent: ${data.accent}`;
      }
    } catch (_) {}
    if (summary) { requestSummary.textContent = summary; requestSummary.hidden = false; }
  }
})();
