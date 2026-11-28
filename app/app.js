// DealVerdict front end: renders the checked deals from data.js, wires up
// search and filters, computes each verdict from the two checked prices,
// and opens a detail dialog per deal. No network requests: everything the
// page shows ships in app/.

import { CHECKED_AT, DEALS } from './data.js';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const CATEGORY_HUES = {
  'Laptops': 222,
  'Audio': 275,
  'TVs & Monitors': 200,
  'Gaming': 150,
  'PC Parts': 185,
  'Phones & Tablets': 250,
  'Wearables': 320,
  'Smart Home': 95,
  'Home': 35,
  'Kitchen': 12,
  'Tools & Power': 45,
  'Cameras': 290,
};

function discountPct(deal) {
  return Math.round((1 - deal.sale / deal.usual) * 100);
}

function savings(deal) {
  return deal.usual - deal.sale;
}

function verdictFor(deal) {
  const pct = discountPct(deal);
  if (pct >= 45) return { key: 'strong', label: 'Strong deal' };
  if (pct >= 30) return { key: 'good', label: 'Good deal' };
  if (pct >= 18) return { key: 'fair', label: 'Fair cut' };
  return { key: 'small', label: 'Small cut' };
}

const enriched = DEALS.map((deal) => ({
  ...deal,
  pct: discountPct(deal),
  save: savings(deal),
  verdict: verdictFor(deal),
}));

const state = {
  query: '',
  category: 'All',
  store: 'All stores',
  minPct: 0,
  sort: 'discount',
};

const grid = document.querySelector('#grid');
const empty = document.querySelector('#empty');
const resultCount = document.querySelector('#result-count');
const searchInput = document.querySelector('#search');
const storeFilter = document.querySelector('#store-filter');
const minFilter = document.querySelector('#min-filter');
const sortSelect = document.querySelector('#sort');
const chipRow = document.querySelector('#category-chips');
const dialog = document.querySelector('#deal-dialog');
const dialogBody = document.querySelector('#dialog-body');

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function fillStats() {
  const stores = new Set(enriched.map((d) => d.store));
  const avg = Math.round(enriched.reduce((sum, d) => sum + d.pct, 0) / enriched.length);
  const strong = enriched.filter((d) => d.verdict.key === 'strong').length;
  document.querySelector('#stat-count').textContent = String(enriched.length);
  document.querySelector('#stat-stores').textContent = String(stores.size);
  document.querySelector('#stat-avg').textContent = `${avg}%`;
  document.querySelector('#stat-strong').textContent = String(strong);
  document.querySelector('#checked-at').textContent = CHECKED_AT;
  document.querySelector('#checked-at-footer').textContent = CHECKED_AT;
}

function buildFilters() {
  const stores = ['All stores', ...new Set(enriched.map((d) => d.store))];
  storeFilter.innerHTML = stores
    .map((store) => `<option value="${escapeHtml(store)}">${escapeHtml(store)}</option>`)
    .join('');

  const categories = ['All', ...new Set(enriched.map((d) => d.category))];
  chipRow.innerHTML = categories
    .map((cat) => `<button type="button" class="chip" data-category="${escapeHtml(cat)}" aria-pressed="${cat === state.category}">${escapeHtml(cat)}</button>`)
    .join('');
  chipRow.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    state.category = button.dataset.category;
    for (const chip of chipRow.querySelectorAll('.chip')) {
      chip.setAttribute('aria-pressed', String(chip.dataset.category === state.category));
    }
    render();
  });
}

function visibleDeals() {
  const q = state.query.trim().toLowerCase();
  const filtered = enriched.filter((deal) => {
    if (state.category !== 'All' && deal.category !== state.category) return false;
    if (state.store !== 'All stores' && deal.store !== state.store) return false;
    if (deal.pct < state.minPct) return false;
    if (q) {
      const haystack = `${deal.product} ${deal.store} ${deal.category} ${deal.blurb}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  const sorters = {
    'discount': (a, b) => b.pct - a.pct || b.save - a.save,
    'savings': (a, b) => b.save - a.save,
    'price-low': (a, b) => a.sale - b.sale,
    'price-high': (a, b) => b.sale - a.sale,
  };
  return filtered.sort(sorters[state.sort]);
}

function cardHtml(deal) {
  const hue = CATEGORY_HUES[deal.category] ?? 220;
  return `
  <article class="card">
    <div class="tile" style="--hue:${hue}">
      <p class="pct">-${deal.pct}%<small>vs usual price</small></p>
      <p class="cat">${escapeHtml(deal.category)}</p>
    </div>
    <h3>${escapeHtml(deal.product)}</h3>
    <p class="meta">at <strong>${escapeHtml(deal.store)}</strong></p>
    <p class="prices">
      <span class="sale">${money.format(deal.sale)}</span>
      <span class="usual">${money.format(deal.usual)}</span>
      <span class="save">save ${money.format(deal.save)}</span>
    </p>
    <p class="verdict ${deal.verdict.key}">${deal.verdict.label}</p>
    <p class="evidence">${escapeHtml(deal.evidence)}</p>
    <p class="blurb">${escapeHtml(deal.blurb)}</p>
    <div class="card-actions">
      <a class="store-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">View at ${escapeHtml(deal.store)}</a>
      <button type="button" class="detail-btn" data-detail="${escapeHtml(deal.id)}">Details</button>
    </div>
    <p class="checked">Price checked ${CHECKED_AT} &middot; read in: ${escapeHtml(deal.source)}</p>
  </article>`;
}

function render() {
  const deals = visibleDeals();
  grid.innerHTML = deals.map(cardHtml).join('');
  empty.hidden = deals.length > 0;
  resultCount.textContent = deals.length === enriched.length
    ? `Showing all ${deals.length} checked deals`
    : `Showing ${deals.length} of ${enriched.length} checked deals`;
}

function openDetail(deal) {
  dialogBody.innerHTML = `
    <h2 id="dialog-title">${escapeHtml(deal.product)}</h2>
    <p class="verdict ${deal.verdict.key}">${deal.verdict.label} &mdash; ${deal.pct}% below the usual price</p>
    <p class="prices">
      <span class="sale">${money.format(deal.sale)}</span>
      <span class="usual">${money.format(deal.usual)}</span>
      <span class="save">save ${money.format(deal.save)}</span>
    </p>
    <p>${escapeHtml(deal.blurb)}</p>
    <dl>
      <dt>Store</dt><dd>${escapeHtml(deal.store)}</dd>
      <dt>Category</dt><dd>${escapeHtml(deal.category)}</dd>
      <dt>Evidence</dt><dd>${escapeHtml(deal.evidence)}</dd>
      <dt>Price read in</dt><dd>${escapeHtml(deal.source)}</dd>
      <dt>Checked</dt><dd>${CHECKED_AT}</dd>
    </dl>
    <p><a class="store-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">View at ${escapeHtml(deal.store)}</a></p>
    <p class="checked">Prices change through Cyber Monday; confirm at the store before buying.</p>`;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function applyHash() {
  const hash = window.location.hash || '#/';
  const dealMatch = hash.match(/^#\/deal\/([\w-]+)$/);
  if (dealMatch) {
    const deal = enriched.find((d) => d.id === dealMatch[1]);
    if (deal) openDetail(deal);
    return;
  }
  const catMatch = hash.match(/^#\/category\/(.+)$/);
  if (catMatch) {
    const wanted = decodeURIComponent(catMatch[1]);
    if ([...chipRow.querySelectorAll('.chip')].some((c) => c.dataset.category === wanted)) {
      state.category = wanted;
      for (const chip of chipRow.querySelectorAll('.chip')) {
        chip.setAttribute('aria-pressed', String(chip.dataset.category === wanted));
      }
      render();
    }
    return;
  }
  const minMatch = hash.match(/^#\/min\/(\d+)$/);
  if (minMatch) {
    state.minPct = Number(minMatch[1]);
    minFilter.value = String(state.minPct);
    render();
  }
}

searchInput.addEventListener('input', () => {
  state.query = searchInput.value;
  render();
});
storeFilter.addEventListener('change', () => {
  state.store = storeFilter.value;
  render();
});
minFilter.addEventListener('change', () => {
  state.minPct = Number(minFilter.value);
  render();
});
sortSelect.addEventListener('change', () => {
  state.sort = sortSelect.value;
  render();
});
grid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-detail]');
  if (!button) return;
  const deal = enriched.find((d) => d.id === button.dataset.detail);
  if (deal) openDetail(deal);
});
window.addEventListener('hashchange', applyHash);

fillStats();
buildFilters();
render();
applyHash();
