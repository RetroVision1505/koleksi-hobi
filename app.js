const STORAGE_ITEMS_KEY = 'koleksi_hobi_items_v2';
const STORAGE_BRANDS_KEY = 'koleksi_hobi_brands_v2';
const STORAGE_THEME_KEY = 'koleksi_hobi_theme_v1';
const STORAGE_VIEW_KEY = 'koleksi_hobi_view_v1';

const IDB_NAME = 'koleksi_hobi_db';
const IDB_VERSION = 1;
const IDB_STORE = 'app_state';

function openHobbyDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB tidak didukung'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await openHobbyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value) {
  const db = await openHobbyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', mode);
  localStorage.setItem(STORAGE_THEME_KEY, mode);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', mode === 'dark' ? '#0f172a' : '#f6f8fb');
  }

  document.querySelectorAll('#theme-switch .switch-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === mode);
  });
}

document.getElementById('theme-switch').addEventListener('click', (e) => {
  const btn = e.target.closest('.switch-btn');
  if (!btn) return;
  applyTheme(btn.dataset.theme);
  showToast(btn.dataset.theme === 'dark' ? 'Dark Mode aktif' : 'Light Mode aktif');
});

applyTheme(localStorage.getItem(STORAGE_THEME_KEY) || 'light');

const DEFAULT_BRANDS = [
  { name: 'Hot Wheels', logo: 'hot-wheels.png' },
  { name: 'Jada', logo: 'jada.png' },
  { name: 'Majorette', logo: 'majorette.png' },
  { name: 'Mini GT', logo: 'mini-gt.png' },
  { name: 'Gundam', logo: 'gundam.png' },
  { name: 'Action Figure', logo: 'action-figure.png' }
];

const TILE_PASTELS = [
  { bg: '#e8f1ff', fg: '#3b82f6' },
  { bg: '#fff0e6', fg: '#f97316' },
  { bg: '#e6f7f1', fg: '#10b981' },
  { bg: '#f1ecff', fg: '#7c3aed' },
  { bg: '#ffe8ec', fg: '#e11d48' }
];

let allItems = [];
let allBrands = DEFAULT_BRANDS.map((b) => ({ ...b }));

let selectedBrandPage = null;
let activeStatus = 'Semua';
let activeCondition = 'Semua';
let activeSort = 'newest';
let activeViewMode = localStorage.getItem(STORAGE_VIEW_KEY) || 'grid';
let activeExpenseMonth = 'all';
let activeExpenseView = 'timeline';
let selectedCalendarDay = null;
let calendarViewYm = getTodayDateStr().slice(0, 7);
let dpViewYm = getTodayDateStr().slice(0, 7);
let searchQuery = '';
let deferredPrompt = null;

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateIndo(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthName = months[Number(parts[1]) - 1] || parts[1];
  return `${Number(parts[2])} ${monthName} ${parts[0]}`;
}

function formatMonthLabel(ymStr) {
  if (!ymStr || ymStr === 'all') return 'Semua Waktu';
  if (ymStr === 'undated') return 'Tanpa Tanggal';
  const parts = ymStr.split('-');
  if (parts.length !== 2) return ymStr;
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const monthName = months[Number(parts[1]) - 1] || parts[1];
  return `${monthName} ${parts[0]}`;
}

const slugifyBrand = (name) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-') + '.png';

function normalizeBrands(list) {
  return list.map((b) => {
    if (typeof b === 'string') {
      return { name: b, logo: slugifyBrand(b) };
    }
    return {
      name: b.name,
      logo: b.logo && b.logo.trim() ? b.logo.trim() : slugifyBrand(b.name)
    };
  });
}

const formatRupiah = (angka) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(angka || 0);

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

async function saveAllState() {
  refreshAllViews();
  try {
    await idbSet('items', allItems);
    await idbSet('brands', allBrands);
    // Hapus sisa data lama di localStorage setelah sukses masuk IndexedDB
    localStorage.removeItem(STORAGE_ITEMS_KEY);
    localStorage.removeItem(STORAGE_BRANDS_KEY);
  } catch (err) {
    // Fallback darurat ke localStorage jika browser memblokir IndexedDB (mis. mode incognito ketat)
    try {
      localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(allItems));
      localStorage.setItem(STORAGE_BRANDS_KEY, JSON.stringify(allBrands));
    } catch (_) {
      showToast('Penyimpanan penuh! Export backup JSON segera.');
    }
  }
}

function refreshAllViews() {
  const brandNames = allBrands.map((b) => b.name);
  if (selectedBrandPage && selectedBrandPage !== 'All' && !brandNames.includes(selectedBrandPage)) {
    closeBrandDetail();
    return;
  }
  renderDashboard();
  renderExpensesPage();
  renderBrandManagement();
  if (selectedBrandPage) {
    renderBrandDetail();
  }
}

async function initApp() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // 1. Cek data utama di IndexedDB terlebih dahulu
  try {
    const [dbBrands, dbItems] = await Promise.all([
      idbGet('brands'),
      idbGet('items')
    ]);

    if (Array.isArray(dbBrands) && dbBrands.length > 0) {
      allBrands = normalizeBrands(dbBrands);
    }

    if (Array.isArray(dbItems)) {
      allItems = dbItems;
      refreshAllViews();
      return;
    }
  } catch (_) {}

  // 2. Migrasi otomatis jika masih ada data lama di localStorage
  const legacyBrands = localStorage.getItem(STORAGE_BRANDS_KEY);
  if (legacyBrands) {
    try {
      const parsed = JSON.parse(legacyBrands);
      if (Array.isArray(parsed) && parsed.length > 0) {
        allBrands = normalizeBrands(parsed);
      }
    } catch (_) {}
  }

  const legacyItems = localStorage.getItem(STORAGE_ITEMS_KEY);
  if (legacyItems) {
    try {
      const parsedItems = JSON.parse(legacyItems);
      if (Array.isArray(parsedItems)) {
        allItems = parsedItems;
        await saveAllState();
        return;
      }
    } catch (_) {}
  }

  // 3. Muat data bawaan dari data.json jika penyimpanan benar-benar baru
  try {
    const res = await fetch('data.json');
    const data = await res.json();
    if (Array.isArray(data)) {
      allItems = data;
    } else if (data && Array.isArray(data.items)) {
      allItems = data.items;
      if (Array.isArray(data.brands) && data.brands.length > 0) {
        allBrands = normalizeBrands(data.brands);
      }
    }
  } catch (_) {
    allItems = [];
  }

  await saveAllState();
}

/* ==================== NAVIGASI 3 TAB UTAMA ==================== */
function switchMainTab(tabId) {
  selectedBrandPage = null;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  document.querySelectorAll('.app-page').forEach((page) => {
    page.hidden = page.id !== tabId;
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('bottom-nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn) return;
  switchMainTab(btn.dataset.tab);
});

/* ==================== DASHBOARD (KPI + TILE MEREK) ==================== */
function getFallbackSvg(brandName) {
  const lower = brandName.toLowerCase();
  if (lower === 'all') {
    return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`;
  }
  if (lower.includes('gundam') || lower.includes('figure') || lower.includes('shf') || lower.includes('blokees')) {
    return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 7v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V7l-8-5z"/><path d="M9 11h6"/></svg>`;
  }
  return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`;
}

function renderBrandLogoHtml(brandObj) {
  const logoSrc = brandObj.logo || slugifyBrand(brandObj.name);
  return `
    <img src="${logoSrc}" alt="${brandObj.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-flex';" />
    <span style="display:none; align-items:center; justify-content:center;">${getFallbackSvg(brandObj.name)}</span>
  `;
}

function renderDashboard() {
  const owned = allItems.filter((i) => i.status === 'Koleksi');
  const wishlist = allItems.filter((i) => i.status === 'Wishlist');

  const totalSpent = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const totalWish = wishlist.reduce((s, i) => s + (Number(i.price) || 0), 0);

  document.getElementById('dash-spent').textContent = formatRupiah(totalSpent);
  document.getElementById('dash-owned-count').textContent = `${owned.length} item terkumpul`;

  document.getElementById('dash-wishlist').textContent = formatRupiah(totalWish);
  document.getElementById('dash-wishlist-count').textContent = `${wishlist.length} item target`;

  const tilesGrid = document.getElementById('brand-tiles-grid');

  const allTileHtml = `
    <button type="button" class="brand-tile tile-all jelly jelly-hover" onclick="openBrandDetail('All')">
      <span class="tile-icon" style="background:#ffffff;color:#3b82f6;">${getFallbackSvg('all')}</span>
      <span class="tile-name">Semua Koleksi</span>
      <span class="tile-count has-items">${allItems.length} item</span>
    </button>
  `;

  const brandTilesHtml = allBrands
    .map((brandObj, originalIdx) => ({
      brandObj,
      originalIdx,
      itemCount: allItems.filter((i) => i.brand === brandObj.name).length
    }))
    .sort((a, b) => b.itemCount - a.itemCount || a.originalIdx - b.originalIdx)
    .map(({ brandObj, itemCount }, idx) => {
      const palette = TILE_PASTELS[idx % TILE_PASTELS.length];
      return `
        <button type="button" class="brand-tile jelly jelly-hover" onclick="openBrandDetail('${brandObj.name.replace(/'/g, "\\'")}')">
          <span class="tile-count ${itemCount > 0 ? 'has-items' : ''}">${itemCount}</span>
          <span class="tile-icon" style="color:${palette.fg};">
            ${renderBrandLogoHtml(brandObj)}
          </span>
          <span class="tile-name">${brandObj.name}</span>
        </button>
      `;
    })
    .join('');

  tilesGrid.innerHTML = allTileHtml + brandTilesHtml;
}

/* ==================== DETAIL PAGE PER MEREK ==================== */
window.openBrandDetail = (brandName) => {
  selectedBrandPage = brandName;
  activeStatus = 'Semua';
  activeCondition = 'Semua';
  searchQuery = '';
  document.getElementById('search-input').value = '';
  document.querySelectorAll('#status-switch .switch-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.status === 'Semua');
  });
  resetConditionFilterUI();
  document.getElementById('custom-cond-filter').hidden = false;

  document.querySelectorAll('.app-page').forEach((p) => (p.hidden = true));
  document.getElementById('page-brand-detail').hidden = false;
  renderBrandDetail();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function closeBrandDetail() {
  switchMainTab('page-dashboard');
}

document.getElementById('btn-back-dashboard').addEventListener('click', closeBrandDetail);

function renderBrandDetail() {
  if (!selectedBrandPage) return;

  const isAll = selectedBrandPage === 'All';
  document.getElementById('detail-title').textContent = isAll ? 'Semua Koleksi' : selectedBrandPage;
  document.getElementById('detail-sub').textContent = isAll
    ? 'Gabungan seluruh merek'
    : `Rak koleksi & wishlist ${selectedBrandPage}`;

  const brandItems = isAll
    ? allItems
    : allItems.filter((i) => i.brand === selectedBrandPage);

  const owned = brandItems.filter((i) => i.status === 'Koleksi');
  const wishlist = brandItems.filter((i) => i.status === 'Wishlist');

  const spent = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const wishBudget = wishlist.reduce((s, i) => s + (Number(i.price) || 0), 0);

  document.getElementById('detail-spent').textContent = formatRupiah(spent);
  document.getElementById('detail-owned-count').textContent = `${owned.length} item`;
  document.getElementById('detail-wishlist').textContent = formatRupiah(wishBudget);
  document.getElementById('detail-wishlist-count').textContent = `${wishlist.length} target`;

  const q = searchQuery.toLowerCase().trim();
  const visible = brandItems
    .filter((item) => {
      const matchStatus = activeStatus === 'Semua' || item.status === activeStatus;
      const matchCondition =
        activeStatus === 'Wishlist' ||
        activeCondition === 'Semua' ||
        item.condition === activeCondition;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        (item.scale && item.scale.toLowerCase().includes(q)) ||
        (item.condition && item.condition.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q));
      return matchStatus && matchCondition && matchQuery;
    })
    .sort((a, b) => {
      if (activeSort === 'price-desc') return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (activeSort === 'price-asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (activeSort === 'name-asc') return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
      return 0; // 'newest' mengikuti urutan asli (terbaru di atas)
    });

  const grid = document.getElementById('catalog-grid');
  grid.classList.remove('view-compact', 'view-list');
  if (activeViewMode === 'compact') grid.classList.add('view-compact');
  if (activeViewMode === 'list') grid.classList.add('view-list');

  if (visible.length === 0) {
    grid.innerHTML = `<div class="empty-state">Belum ada item di <b>${isAll ? 'Semua Koleksi' : selectedBrandPage}</b>. Klik <b>+ Tambah</b> untuk mengisi.</div>`;
    return;
  }

  grid.innerHTML = visible
    .map((item) => {
      const isKoleksi = item.status === 'Koleksi';
      const badgeClass = isKoleksi ? 'badge-koleksi' : 'badge-wishlist';
      const fallbackImg = `https://placehold.co/400x300/e8f1ff/3b82f6?text=${encodeURIComponent(item.brand)}`;

      const condBadge = item.condition
        ? `<span class="item-cond-pill">${item.condition}</span>`
        : '';
      const listStatusBadge = activeViewMode === 'list'
        ? `<span class="item-list-badge ${badgeClass}">${item.status}</span>`
        : '';

      return `
        <article class="item-card jelly jelly-hover" onclick="openItemDetail('${item.id}')">
          <div class="item-thumb">
            <img src="${item.image || fallbackImg}" alt="${item.name}" onerror="this.src='${fallbackImg}'" />
            <span class="badge-status ${badgeClass}">${item.status}</span>
          </div>
          <div class="item-body">
            <div class="item-meta">
              <span>${item.brand}</span>
              <span>${item.scale || '-'}</span>
            </div>
            <h2 class="item-title">${item.name}</h2>
            ${condBadge}
            <p class="item-notes">${item.notes || ''}</p>
            <div class="item-footer">
              <div class="item-price">${formatRupiah(item.price)}</div>
              ${listStatusBadge}
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

/* Toggle Mode Tampilan: Grid (2 col) -> Compact (3 col) -> List */
const VIEW_MODE_ICONS = {
  grid: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>`,
  compact: `<rect x="3" y="3" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="3" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="3" width="4.5" height="4.5" rx="1"/><rect x="3" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="3" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1"/>`,
  list: `<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1.2"/><circle cx="4" cy="12" r="1.2"/><circle cx="4" cy="18" r="1.2"/>`
};

function syncViewModeButton() {
  const iconEl = document.getElementById('view-mode-icon');
  const btnEl = document.getElementById('btn-view-mode');
  if (iconEl) iconEl.innerHTML = VIEW_MODE_ICONS[activeViewMode] || VIEW_MODE_ICONS.grid;
  if (btnEl) btnEl.classList.toggle('is-filtered', activeViewMode !== 'grid');
}

document.getElementById('btn-view-mode')?.addEventListener('click', () => {
  const order = ['grid', 'compact', 'list'];
  const nextIdx = (order.indexOf(activeViewMode) + 1) % order.length;
  activeViewMode = order[nextIdx];
  localStorage.setItem(STORAGE_VIEW_KEY, activeViewMode);
  syncViewModeButton();
  renderBrandDetail();

  const labels = { grid: 'Tampilan Grid', compact: 'Tampilan Grid Compact', list: 'Tampilan List' };
  showToast(labels[activeViewMode]);
});

syncViewModeButton();

/* Custom Dropdown Filter Kondisi & Sortir */
const customCondFilterEl = document.getElementById('custom-cond-filter');
const condFilterTriggerEl = document.getElementById('cond-filter-trigger');
const condFilterMenuEl = document.getElementById('cond-filter-menu');
const condFilterLabelEl = document.getElementById('cond-filter-label');

const customSortEl = document.getElementById('custom-sort');
const sortTriggerEl = document.getElementById('sort-trigger');
const sortMenuEl = document.getElementById('sort-menu');
const sortLabelEl = document.getElementById('sort-label');

function closeCondFilterMenu() {
  customCondFilterEl.classList.remove('open');
  condFilterTriggerEl.setAttribute('aria-expanded', 'false');
  condFilterMenuEl.hidden = true;
}

function closeSortMenu() {
  customSortEl.classList.remove('open');
  sortTriggerEl.setAttribute('aria-expanded', 'false');
  sortMenuEl.hidden = true;
}

function resetConditionFilterUI() {
  activeCondition = 'Semua';
  condFilterLabelEl.textContent = 'Kondisi';
  condFilterTriggerEl.classList.remove('is-filtered');
  condFilterMenuEl.querySelectorAll('.sort-option').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.condition === 'Semua');
  });
  closeCondFilterMenu();
}

document.getElementById('status-switch').addEventListener('click', (e) => {
  if (!e.target.classList.contains('switch-btn')) return;
  document.querySelectorAll('#status-switch .switch-btn').forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  activeStatus = e.target.dataset.status;

  if (activeStatus === 'Wishlist') {
    customCondFilterEl.hidden = true;
    resetConditionFilterUI();
  } else {
    customCondFilterEl.hidden = false;
  }

  renderBrandDetail();
});

condFilterTriggerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  closeSortMenu();
  const isOpen = !condFilterMenuEl.hidden;
  if (isOpen) {
    closeCondFilterMenu();
  } else {
    customCondFilterEl.classList.add('open');
    condFilterTriggerEl.setAttribute('aria-expanded', 'true');
    condFilterMenuEl.hidden = false;
  }
});

condFilterMenuEl.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option');
  if (!opt) return;
  activeCondition = opt.dataset.condition;
  const isAll = activeCondition === 'Semua';
  condFilterLabelEl.textContent = isAll ? 'Kondisi' : activeCondition;
  condFilterTriggerEl.classList.toggle('is-filtered', !isAll);
  condFilterMenuEl.querySelectorAll('.sort-option').forEach((btn) => {
    btn.classList.toggle('active', btn === opt);
  });
  closeCondFilterMenu();
  renderBrandDetail();
});

document.getElementById('search-input').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderBrandDetail();
});

sortTriggerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  closeCondFilterMenu();
  const isOpen = !sortMenuEl.hidden;
  if (isOpen) {
    closeSortMenu();
  } else {
    customSortEl.classList.add('open');
    sortTriggerEl.setAttribute('aria-expanded', 'true');
    sortMenuEl.hidden = false;
  }
});

sortMenuEl.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option');
  if (!opt) return;
  activeSort = opt.dataset.sort;
  sortLabelEl.textContent = opt.querySelector('span').textContent;
  sortMenuEl.querySelectorAll('.sort-option').forEach((btn) => {
    btn.classList.toggle('active', btn === opt);
  });
  closeSortMenu();
  renderBrandDetail();
});

document.addEventListener('click', (e) => {
  if (!customCondFilterEl.contains(e.target)) closeCondFilterMenu();
  if (!customSortEl.contains(e.target)) closeSortMenu();
});

/* ==================== PAGE RINCIAN KELUAR DUIT ==================== */
const MONTHS_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function getAvailableYears(itemsList) {
  const curYear = new Date().getFullYear();
  const years = new Set([curYear, curYear - 1, curYear - 2]);
  itemsList.forEach((item) => {
    if (item.buyDate && item.buyDate.length >= 4) {
      const y = Number(item.buyDate.slice(0, 4));
      if (!Number.isNaN(y)) years.add(y);
    }
  });
  return Array.from(years).sort((a, b) => b - a);
}

function populateYmDropdowns(monthMenuEl, yearMenuEl, activeYm, yearsList, useShortMonth = false) {
  if (!monthMenuEl || !yearMenuEl) return;
  const [selYear, selMonth] = activeYm.split('-');
  const monthNames = useShortMonth ? MONTHS_SHORT : MONTHS_FULL;

  monthMenuEl.innerHTML = monthNames
    .map((name, idx) => {
      const mVal = String(idx + 1).padStart(2, '0');
      return `
        <button type="button" class="sort-option ${selMonth === mVal ? 'active' : ''}" data-month="${mVal}">
          <span>${name}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
      `;
    })
    .join('');

  yearMenuEl.innerHTML = yearsList
    .map((yr) => {
      const yVal = String(yr);
      return `
        <button type="button" class="sort-option ${selYear === yVal ? 'active' : ''}" data-year="${yVal}">
          <span>${yVal}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
      `;
    })
    .join('');
}

function renderExpenseCalendar(allOwned) {
  const calGridEl = document.getElementById('expense-cal-grid');
  const calMonthLabelEl = document.getElementById('cal-month-label');
  const calYearLabelEl = document.getElementById('cal-year-label');
  const selectedBarEl = document.getElementById('cal-selected-bar');
  const selectedTextEl = document.getElementById('cal-selected-text');
  if (!calGridEl || !calMonthLabelEl || !calYearLabelEl) return;

  const [yStr, mStr] = calendarViewYm.split('-');
  calMonthLabelEl.textContent = MONTHS_SHORT[Number(mStr) - 1] || mStr;
  calYearLabelEl.textContent = yStr;

  populateYmDropdowns(
    document.getElementById('cal-month-menu'),
    document.getElementById('cal-year-menu'),
    calendarViewYm,
    getAvailableYears(allOwned),
    true
  );

  // Hitung jumlah transaksi & total per tanggal di bulan kalender aktif
  const dailyMap = {};
  allOwned.forEach((item) => {
    if (item.buyDate && item.buyDate.startsWith(calendarViewYm)) {
      if (!dailyMap[item.buyDate]) dailyMap[item.buyDate] = { count: 0, total: 0 };
      dailyMap[item.buyDate].count += 1;
      dailyMap[item.buyDate].total += Number(item.price) || 0;
    }
  });

  const [y, m] = calendarViewYm.split('-').map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();

  let html = '';
  for (let i = 0; i < firstWeekday; i++) {
    html += `<div class="cal-day-box is-empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${calendarViewYm}-${String(day).padStart(2, '0')}`;
    const info = dailyMap[dateStr];
    const isSelected = selectedCalendarDay === dateStr;
    if (info) {
      html += `
        <button type="button" class="cal-day-box has-spend jelly ${isSelected ? 'is-active-day' : ''}" data-date="${dateStr}">
          <span>${day}</span>
          <span class="cal-day-dot">${info.count}x</span>
        </button>
      `;
    } else {
      html += `<div class="cal-day-box"><span>${day}</span></div>`;
    }
  }

  calGridEl.innerHTML = html;

  if (selectedCalendarDay && selectedBarEl && selectedTextEl) {
    selectedBarEl.hidden = false;
    selectedTextEl.textContent = `Tanggal dipilih: ${formatDateIndo(selectedCalendarDay)}`;
  } else if (selectedBarEl) {
    selectedBarEl.hidden = true;
  }
}

function renderExpensesPage() {
  const allOwned = allItems.filter((i) => i.status === 'Koleksi');

  // Kumpulkan daftar bulan unik dari item Koleksi
  const monthSet = new Set();
  let hasUndated = false;
  allOwned.forEach((item) => {
    if (item.buyDate && item.buyDate.length >= 7) {
      monthSet.add(item.buyDate.slice(0, 7));
    } else {
      hasUndated = true;
    }
  });

  const sortedMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
  if (activeExpenseMonth !== 'all' && activeExpenseMonth !== 'undated' && !monthSet.has(activeExpenseMonth)) {
    activeExpenseMonth = 'all';
  }
  if (activeExpenseMonth === 'undated' && !hasUndated) {
    activeExpenseMonth = 'all';
  }

  // Render menu dropdown bulan
  const monthMenuEl = document.getElementById('expense-month-menu');
  const monthLabelEl = document.getElementById('expense-month-label');
  const monthTriggerEl = document.getElementById('expense-month-trigger');

  if (monthMenuEl && monthLabelEl) {
    const options = [{ val: 'all', label: 'Semua Waktu' }];
    sortedMonths.forEach((ym) => options.push({ val: ym, label: formatMonthLabel(ym) }));
    if (hasUndated) options.push({ val: 'undated', label: 'Tanpa Tanggal' });

    monthMenuEl.innerHTML = options
      .map(
        (opt) => `
        <button type="button" class="sort-option ${activeExpenseMonth === opt.val ? 'active' : ''}" data-month="${opt.val}">
          <span>${opt.label}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
      `
      )
      .join('');

    monthLabelEl.textContent = formatMonthLabel(activeExpenseMonth);
    monthTriggerEl.classList.toggle('is-filtered', activeExpenseMonth !== 'all');
  }

  renderExpenseCalendar(allOwned);

  // Filter item sesuai periode bulan / tanggal kalender yang dipilih
  const owned = allOwned.filter((item) => {
    if (selectedCalendarDay) return item.buyDate === selectedCalendarDay;
    if (activeExpenseMonth === 'all') return true;
    if (activeExpenseMonth === 'undated') return !item.buyDate;
    return item.buyDate && item.buyDate.startsWith(activeExpenseMonth);
  });

  const total = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const avg = owned.length > 0 ? Math.round(total / owned.length) : 0;

  const brandTotals = {};
  owned.forEach((item) => {
    brandTotals[item.brand] = (brandTotals[item.brand] || 0) + (Number(item.price) || 0);
  });

  const sortedBrands = Object.entries(brandTotals).sort((a, b) => b[1] - a[1]);
  const topBrand = sortedBrands.length > 0 ? sortedBrands[0][0] : '-';

  document.getElementById('exp-total-label').textContent = selectedCalendarDay
    ? `Belanja ${formatDateIndo(selectedCalendarDay)}`
    : activeExpenseMonth === 'all'
      ? 'Total Pengeluaran'
      : `Belanja ${formatMonthLabel(activeExpenseMonth)}`;
  document.getElementById('exp-total').textContent = formatRupiah(total);
  document.getElementById('exp-count').textContent = `${owned.length} item dibeli`;
  document.getElementById('exp-avg').textContent = formatRupiah(avg);
  document.getElementById('exp-top-brand').textContent = `Terbanyak: ${topBrand}`;

  const breakdownEl = document.getElementById('expense-breakdown');
  if (sortedBrands.length === 0) {
    breakdownEl.innerHTML = `<p class="settings-desc">Belum ada catatan pengeluaran pada periode ini.</p>`;
  } else {
    breakdownEl.innerHTML = sortedBrands
      .map(([brand, amt]) => {
        const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span>${brand} (${pct}%)</span>
              <span>${formatRupiah(amt)}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  const historyEl = document.getElementById('expense-history');
  if (owned.length === 0) {
    historyEl.innerHTML = `<p class="settings-desc">Belum ada item berstatus Koleksi pada periode ini.</p>`;
    return;
  }

  const renderItemRowHtml = (item) => {
    const fallbackImg = `https://placehold.co/120x120/e8f1ff/3b82f6?text=${encodeURIComponent(item.brand)}`;
    const subMeta = [
      item.brand,
      item.scale,
      item.condition,
      activeExpenseView === 'price' && item.buyDate ? formatDateIndo(item.buyDate) : ''
    ]
      .filter(Boolean)
      .join(' • ');
    return `
      <button type="button" class="expense-item-row jelly" onclick="openItemDetail('${item.id}')">
        <img class="expense-item-thumb" src="${item.image || fallbackImg}" alt="${item.name}" onerror="this.src='${fallbackImg}'" />
        <div class="expense-item-info">
          <strong>${item.name}</strong>
          <span>${subMeta}</span>
        </div>
        <div class="expense-item-right">
          <div class="expense-item-price">${formatRupiah(item.price)}</div>
          <svg class="expense-item-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
      </button>
    `;
  };

  if (activeExpenseView === 'timeline') {
    const groups = {};
    owned.forEach((item) => {
      const key = item.buyDate || '0000-00-00';
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });

    const sortedDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    historyEl.innerHTML = sortedDates
      .map((dateKey) => {
        const dayItems = groups[dateKey];
        const daySum = dayItems.reduce((s, i) => s + (Number(i.price) || 0), 0);
        const dateLabel = dateKey === '0000-00-00' ? 'Tanpa Tanggal' : formatDateIndo(dateKey);
        return `
          <div class="timeline-date-group">
            <div class="timeline-date-header">
              <span>${dateLabel}</span>
              <span class="timeline-date-total">${formatRupiah(daySum)}</span>
            </div>
            ${dayItems.map(renderItemRowHtml).join('')}
          </div>
        `;
      })
      .join('');
  } else {
    const sortedItems = [...owned].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    historyEl.innerHTML = sortedItems.map(renderItemRowHtml).join('');
  }
}

/* Dropdown Bulan & Tahun Kalender di Tab Rincian */
const calMonthDropdownEl = document.getElementById('cal-month-dropdown');
const calMonthTriggerEl = document.getElementById('cal-month-trigger');
const calMonthMenuEl = document.getElementById('cal-month-menu');

const calYearDropdownEl = document.getElementById('cal-year-dropdown');
const calYearTriggerEl = document.getElementById('cal-year-trigger');
const calYearMenuEl = document.getElementById('cal-year-menu');

function closeCalYmMenus() {
  if (calMonthDropdownEl) {
    calMonthDropdownEl.classList.remove('open');
    calMonthTriggerEl.setAttribute('aria-expanded', 'false');
    calMonthMenuEl.hidden = true;
  }
  if (calYearDropdownEl) {
    calYearDropdownEl.classList.remove('open');
    calYearTriggerEl.setAttribute('aria-expanded', 'false');
    calYearMenuEl.hidden = true;
  }
}

calMonthTriggerEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !calMonthMenuEl.hidden;
  closeCalYmMenus();
  closeExpenseMonthMenu();
  if (!wasOpen) {
    calMonthDropdownEl.classList.add('open');
    calMonthTriggerEl.setAttribute('aria-expanded', 'true');
    calMonthMenuEl.hidden = false;
  }
});

calYearTriggerEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !calYearMenuEl.hidden;
  closeCalYmMenus();
  closeExpenseMonthMenu();
  if (!wasOpen) {
    calYearDropdownEl.classList.add('open');
    calYearTriggerEl.setAttribute('aria-expanded', 'true');
    calYearMenuEl.hidden = false;
  }
});

calMonthMenuEl?.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option[data-month]');
  if (!opt) return;
  const [curY] = calendarViewYm.split('-');
  calendarViewYm = `${curY}-${opt.dataset.month}`;
  closeCalYmMenus();
  renderExpensesPage();
});

calYearMenuEl?.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option[data-year]');
  if (!opt) return;
  const [, curM] = calendarViewYm.split('-');
  calendarViewYm = `${opt.dataset.year}-${curM}`;
  closeCalYmMenus();
  renderExpensesPage();
});

document.getElementById('expense-cal-grid')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.cal-day-box.has-spend');
  if (!btn) return;
  const clickedDate = btn.dataset.date;
  selectedCalendarDay = selectedCalendarDay === clickedDate ? null : clickedDate;
  renderExpensesPage();
});

document.getElementById('btn-clear-cal-day')?.addEventListener('click', () => {
  selectedCalendarDay = null;
  renderExpensesPage();
});

document.getElementById('expense-view-switch')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.switch-btn');
  if (!btn) return;
  document.querySelectorAll('#expense-view-switch .switch-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  activeExpenseView = btn.dataset.view;
  renderExpensesPage();
});

/* Custom Dropdown Filter Bulan di Tab Rincian */
const expenseMonthDropdownEl = document.getElementById('expense-month-dropdown');
const expenseMonthTriggerEl = document.getElementById('expense-month-trigger');
const expenseMonthMenuEl = document.getElementById('expense-month-menu');

function closeExpenseMonthMenu() {
  if (!expenseMonthDropdownEl) return;
  expenseMonthDropdownEl.classList.remove('open');
  expenseMonthTriggerEl.setAttribute('aria-expanded', 'false');
  expenseMonthMenuEl.hidden = true;
}

if (expenseMonthTriggerEl) {
  expenseMonthTriggerEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !expenseMonthMenuEl.hidden;
    if (isOpen) {
      closeExpenseMonthMenu();
    } else {
      expenseMonthDropdownEl.classList.add('open');
      expenseMonthTriggerEl.setAttribute('aria-expanded', 'true');
      expenseMonthMenuEl.hidden = false;
    }
  });

  expenseMonthMenuEl.addEventListener('click', (e) => {
    const opt = e.target.closest('.sort-option');
    if (!opt) return;
    activeExpenseMonth = opt.dataset.month;
    selectedCalendarDay = null;
    if (activeExpenseMonth !== 'all' && activeExpenseMonth !== 'undated') {
      calendarViewYm = activeExpenseMonth;
    }
    closeExpenseMonthMenu();
    renderExpensesPage();
  });
}

/* ==================== KELOLA MEREK DI PENGATURAN ==================== */
function renderBrandManagement() {
  const formChips = document.getElementById('form-brand-chips');
  formChips.innerHTML = allBrands
    .map(
      (b, idx) =>
        `<button type="button" class="chip-btn jelly ${idx === 0 ? 'active' : ''}" data-value="${b.name}">${b.name}</button>`
    )
    .join('');

  const manageList = document.getElementById('brand-manage-list');
  manageList.innerHTML = allBrands
    .map(
      (b) => `
      <span class="brand-tag" title="File logo: ${b.logo}">
        <img class="brand-tag-logo" src="${b.logo}" alt="" onerror="this.style.display='none'" />
        ${b.name}
        <button type="button" title="Hapus merek" onclick="removeBrand('${b.name.replace(/'/g, "\\'")}')">&times;</button>
      </span>
    `
    )
    .join('');
}

document.getElementById('brand-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const nameInput = document.getElementById('new-brand-input');
  const logoInput = document.getElementById('new-brand-logo');
  const nameVal = nameInput.value.trim();
  const logoVal = logoInput.value.trim();
  if (!nameVal) return;

  if (nameVal.toLowerCase() === 'all' || nameVal.toLowerCase() === 'settings' || nameVal.toLowerCase() === 'pengaturan') {
    showToast('Nama tersebut sudah dipakai sistem');
    return;
  }

  const existingIdx = allBrands.findIndex((b) => b.name.toLowerCase() === nameVal.toLowerCase());
  if (existingIdx !== -1) {
    if (logoVal) {
      allBrands[existingIdx].logo = logoVal;
      nameInput.value = '';
      logoInput.value = '';
      saveAllState();
      showToast(`Logo "${allBrands[existingIdx].name}" diperbarui`);
    } else {
      showToast('Merek sudah ada di daftar');
    }
    return;
  }

  allBrands.push({
    name: nameVal,
    logo: logoVal || slugifyBrand(nameVal)
  });
  nameInput.value = '';
  logoInput.value = '';
  saveAllState();
  showToast(`Tile merek "${nameVal}" ditambahkan`);
});

window.removeBrand = (brandName) => {
  if (allBrands.length <= 1) {
    showToast('Minimal harus ada 1 merek');
    return;
  }
  allBrands = allBrands.filter((b) => b.name !== brandName);
  saveAllState();
  showToast(`Merek "${brandName}" dihapus`);
};

/* ==================== MODAL TAMBAH / EDIT ==================== */
const modal = document.getElementById('item-modal');
const form = document.getElementById('item-form');
const priceInputEl = document.getElementById('item-price');

function formatCommaPrice(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function parseCommaPrice(val) {
  return Number(String(val ?? '').replace(/\D/g, '')) || 0;
}

priceInputEl?.addEventListener('input', (e) => {
  e.target.value = formatCommaPrice(e.target.value);
});

function setChipValue(groupId, value) {
  const chips = document.querySelectorAll(`#${groupId} .chip-btn`);
  let matched = false;
  chips.forEach((btn) => {
    const isMatch = btn.dataset.value === value;
    btn.classList.toggle('active', isMatch);
    if (isMatch) matched = true;
  });
  if (!matched && chips.length > 0) chips[0].classList.add('active');
}

function getChipValue(groupId) {
  const active = document.querySelector(`#${groupId} .chip-btn.active`);
  return active ? active.dataset.value : allBrands[0].name;
}

/* Custom Dropdown Kondisi / Status Rakitan */
const condDropdownEl = document.getElementById('condition-dropdown');
const condTriggerEl = document.getElementById('condition-trigger');
const condMenuEl = document.getElementById('condition-menu');
const condLabelEl = document.getElementById('condition-label');
const condInputEl = document.getElementById('item-condition');

function closeConditionMenu() {
  condDropdownEl.classList.remove('open');
  condTriggerEl.setAttribute('aria-expanded', 'false');
  condMenuEl.hidden = true;
}

function setConditionValue(val) {
  const cleanVal = val || '';
  condInputEl.value = cleanVal;

  if (cleanVal) {
    condLabelEl.textContent = cleanVal;
    condTriggerEl.classList.add('has-value');
  } else {
    condLabelEl.textContent = 'Pilih kondisi (opsional)...';
    condTriggerEl.classList.remove('has-value');
  }

  condMenuEl.querySelectorAll('.dropdown-option').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.value === cleanVal);
  });
}

condTriggerEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = !condMenuEl.hidden;
  if (isOpen) {
    closeConditionMenu();
  } else {
    condDropdownEl.classList.add('open');
    condTriggerEl.setAttribute('aria-expanded', 'true');
    condMenuEl.hidden = false;
  }
});

condMenuEl.addEventListener('click', (e) => {
  const opt = e.target.closest('.dropdown-option');
  if (!opt) return;
  setConditionValue(opt.dataset.value);
  closeConditionMenu();
});

/* Custom Date Picker Pastel di Form Input */
const dpEl = document.getElementById('custom-datepicker');
const dpTriggerEl = document.getElementById('datepicker-trigger');
const dpPopoverEl = document.getElementById('datepicker-popover');
const dpLabelEl = document.getElementById('datepicker-label');
const dpInputEl = document.getElementById('item-buy-date');
const dpDaysGridEl = document.getElementById('dp-days-grid');

const dpMonthDropdownEl = document.getElementById('dp-month-dropdown');
const dpMonthTriggerEl = document.getElementById('dp-month-trigger');
const dpMonthMenuEl = document.getElementById('dp-month-menu');
const dpMonthLabelEl = document.getElementById('dp-month-label');

const dpYearDropdownEl = document.getElementById('dp-year-dropdown');
const dpYearTriggerEl = document.getElementById('dp-year-trigger');
const dpYearMenuEl = document.getElementById('dp-year-menu');
const dpYearLabelEl = document.getElementById('dp-year-label');

function closeDpYmMenus() {
  if (dpMonthDropdownEl) {
    dpMonthDropdownEl.classList.remove('open');
    dpMonthTriggerEl.setAttribute('aria-expanded', 'false');
    dpMonthMenuEl.hidden = true;
  }
  if (dpYearDropdownEl) {
    dpYearDropdownEl.classList.remove('open');
    dpYearTriggerEl.setAttribute('aria-expanded', 'false');
    dpYearMenuEl.hidden = true;
  }
}

function closeDatePicker() {
  if (!dpEl) return;
  closeDpYmMenus();
  dpEl.classList.remove('open');
  dpTriggerEl.setAttribute('aria-expanded', 'false');
  dpPopoverEl.hidden = true;
}

function renderDatePickerGrid() {
  if (!dpDaysGridEl) return;
  const [yStr, mStr] = dpViewYm.split('-');
  if (dpMonthLabelEl) dpMonthLabelEl.textContent = MONTHS_FULL[Number(mStr) - 1] || mStr;
  if (dpYearLabelEl) dpYearLabelEl.textContent = yStr;

  const curYear = new Date().getFullYear();
  const dpYears = [];
  for (let yr = curYear + 1; yr >= curYear - 10; yr--) dpYears.push(yr);
  populateYmDropdowns(dpMonthMenuEl, dpYearMenuEl, dpViewYm, dpYears, false);

  const selectedVal = dpInputEl.value;
  const todayVal = getTodayDateStr();
  const [y, m] = dpViewYm.split('-').map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();

  let html = '';
  for (let i = 0; i < firstWeekday; i++) {
    html += `<span class="dp-day-cell is-empty"></span>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${dpViewYm}-${String(d).padStart(2, '0')}`;
    const isSel = dateStr === selectedVal;
    const isToday = dateStr === todayVal;
    html += `<button type="button" class="dp-day-cell jelly ${isSel ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}" data-date="${dateStr}">${d}</button>`;
  }
  dpDaysGridEl.innerHTML = html;
}

function setBuyDateValue(dateStr) {
  const clean = dateStr || '';
  if (dpInputEl) dpInputEl.value = clean;
  if (dpLabelEl && dpTriggerEl) {
    if (clean) {
      dpLabelEl.textContent = formatDateIndo(clean);
      dpTriggerEl.classList.add('has-value');
      if (clean.length >= 7) dpViewYm = clean.slice(0, 7);
    } else {
      dpLabelEl.textContent = 'Pilih tanggal beli...';
      dpTriggerEl.classList.remove('has-value');
    }
  }
  renderDatePickerGrid();
}

dpTriggerEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  closeConditionMenu();
  const isOpen = !dpPopoverEl.hidden;
  if (isOpen) {
    closeDatePicker();
  } else {
    renderDatePickerGrid();
    dpEl.classList.add('open');
    dpTriggerEl.setAttribute('aria-expanded', 'true');
    dpPopoverEl.hidden = false;
  }
});

dpPopoverEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (dpMonthDropdownEl && !dpMonthDropdownEl.contains(e.target) && dpYearDropdownEl && !dpYearDropdownEl.contains(e.target)) {
    closeDpYmMenus();
  }
});

dpMonthTriggerEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !dpMonthMenuEl.hidden;
  closeDpYmMenus();
  if (!wasOpen) {
    dpMonthDropdownEl.classList.add('open');
    dpMonthTriggerEl.setAttribute('aria-expanded', 'true');
    dpMonthMenuEl.hidden = false;
  }
});

dpYearTriggerEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !dpYearMenuEl.hidden;
  closeDpYmMenus();
  if (!wasOpen) {
    dpYearDropdownEl.classList.add('open');
    dpYearTriggerEl.setAttribute('aria-expanded', 'true');
    dpYearMenuEl.hidden = false;
  }
});

dpMonthMenuEl?.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option[data-month]');
  if (!opt) return;
  const [curY] = dpViewYm.split('-');
  dpViewYm = `${curY}-${opt.dataset.month}`;
  closeDpYmMenus();
  renderDatePickerGrid();
});

dpYearMenuEl?.addEventListener('click', (e) => {
  const opt = e.target.closest('.sort-option[data-year]');
  if (!opt) return;
  const [, curM] = dpViewYm.split('-');
  dpViewYm = `${opt.dataset.year}-${curM}`;
  closeDpYmMenus();
  renderDatePickerGrid();
});

dpDaysGridEl?.addEventListener('click', (e) => {
  const btn = e.target.closest('.dp-day-cell[data-date]');
  if (!btn) return;
  setBuyDateValue(btn.dataset.date);
  closeDatePicker();
});

document.getElementById('dp-today-btn')?.addEventListener('click', () => {
  setBuyDateValue(getTodayDateStr());
  closeDatePicker();
});

document.getElementById('dp-clear-btn')?.addEventListener('click', () => {
  setBuyDateValue('');
  closeDatePicker();
});

document.addEventListener('click', (e) => {
  if (!condDropdownEl.contains(e.target)) closeConditionMenu();
  if (dpEl && !dpEl.contains(e.target)) closeDatePicker();
  if (expenseMonthDropdownEl && !expenseMonthDropdownEl.contains(e.target)) closeExpenseMonthMenu();
  if (
    calMonthDropdownEl && !calMonthDropdownEl.contains(e.target) &&
    calYearDropdownEl && !calYearDropdownEl.contains(e.target)
  ) {
    closeCalYmMenus();
  }
});

function toggleConditionVisibility(statusVal) {
  const condGroup = document.getElementById('condition-form-group');
  const dateGroup = document.getElementById('buy-date-form-group');
  const isWishlist = statusVal === 'Wishlist';

  if (condGroup) {
    condGroup.hidden = isWishlist;
    if (isWishlist) {
      setConditionValue('');
      closeConditionMenu();
    }
  }

  if (dateGroup) {
    dateGroup.hidden = isWishlist;
    if (isWishlist) {
      closeDatePicker();
    } else if (dpInputEl && !dpInputEl.value) {
      setBuyDateValue(getTodayDateStr());
    }
  }
}

document.querySelectorAll('.chip-group').forEach((group) => {
  group.addEventListener('click', (e) => {
    if (!e.target.classList.contains('chip-btn')) return;
    group.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');

    if (group.id === 'form-status-chips') {
      toggleConditionVisibility(e.target.dataset.value);
    }
  });
});

function updateImagePreview(src) {
  const preview = document.getElementById('item-image-preview');
  const clearBtn = document.getElementById('btn-clear-image');
  if (src && src.trim()) {
    preview.src = src.trim();
    preview.hidden = false;
    clearBtn.hidden = false;
  } else {
    preview.src = '';
    preview.hidden = true;
    clearBtn.hidden = true;
  }
}

function compressImageFile(file, maxSide = 800, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById('item-image-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const compressedDataUrl = await compressImageFile(file);
    document.getElementById('item-image').value = compressedDataUrl;
    updateImagePreview(compressedDataUrl);
    showToast('Foto siap disimpan');
  } catch (_) {
    showToast('Gagal memproses foto');
  }
  e.target.value = '';
});

document.getElementById('item-image').addEventListener('input', (e) => {
  updateImagePreview(e.target.value);
});

document.getElementById('btn-clear-image').addEventListener('click', () => {
  document.getElementById('item-image').value = '';
  document.getElementById('item-image-file').value = '';
  updateImagePreview('');
});

window.openAddModal = () => {
  form.reset();
  renderBrandManagement();
  document.getElementById('item-id').value = '';
  updateImagePreview('');
  setConditionValue('');
  closeConditionMenu();

  const defaultBrand =
    selectedBrandPage && selectedBrandPage !== 'All' ? selectedBrandPage : allBrands[0].name;
  const defaultStatus = activeStatus === 'Wishlist' ? 'Wishlist' : 'Koleksi';

  document.getElementById('modal-title').textContent =
    selectedBrandPage && selectedBrandPage !== 'All'
      ? `Tambah ${selectedBrandPage}`
      : 'Tambah Item Baru';

  setChipValue('form-brand-chips', defaultBrand);
  setChipValue('form-status-chips', defaultStatus);
  setBuyDateValue(defaultStatus === 'Koleksi' ? getTodayDateStr() : '');
  closeDatePicker();
  toggleConditionVisibility(defaultStatus);
  modal.hidden = false;
};

document.getElementById('btn-close-modal').addEventListener('click', () => {
  closeConditionMenu();
  closeDatePicker();
  modal.hidden = true;
});

modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    closeConditionMenu();
    closeDatePicker();
    modal.hidden = true;
  }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('item-id').value;
  const finalStatus = getChipValue('form-status-chips');
  const buyDateVal = dpInputEl?.value || '';
  const payload = {
    id: id || 'item-' + Date.now(),
    name: document.getElementById('item-name').value.trim(),
    brand: getChipValue('form-brand-chips'),
    status: finalStatus,
    condition: finalStatus === 'Wishlist' ? '' : document.getElementById('item-condition').value.trim(),
    buyDate: finalStatus === 'Wishlist' ? '' : buyDateVal,
    scale: document.getElementById('item-scale').value.trim(),
    price: parseCommaPrice(priceInputEl.value),
    image: document.getElementById('item-image').value.trim(),
    notes: document.getElementById('item-notes').value.trim()
  };

  if (id) {
    const idx = allItems.findIndex((i) => i.id === id);
    if (idx !== -1) allItems[idx] = payload;
    showToast('Item diperbarui');
  } else {
    allItems.unshift(payload);
    showToast(`Ditambahkan ke ${payload.brand}`);
  }

  closeConditionMenu();
  closeDatePicker();
  saveAllState();
  modal.hidden = true;
});

window.editItem = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;

  renderBrandManagement();
  document.getElementById('item-id').value = item.id;
  document.getElementById('item-name').value = item.name;
  setConditionValue(item.condition || '');
  closeConditionMenu();
  closeDatePicker();
  document.getElementById('item-scale').value = item.scale || '';
  priceInputEl.value = item.price ? formatCommaPrice(item.price) : '';
  document.getElementById('item-image').value = item.image || '';
  updateImagePreview(item.image || '');
  document.getElementById('item-notes').value = item.notes || '';
  setChipValue('form-brand-chips', item.brand);
  setChipValue('form-status-chips', item.status);
  setBuyDateValue(item.buyDate || '');
  toggleConditionVisibility(item.status);

  document.getElementById('modal-title').textContent = 'Edit Item';
  modal.hidden = false;
};

window.moveToKoleksi = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;
  item.status = 'Koleksi';
  if (!item.buyDate) item.buyDate = getTodayDateStr();
  saveAllState();
  showToast(`"${item.name}" dipindah ke Koleksi!`);
};

window.deleteItem = (id) => {
  if (!confirm('Yakin mau menghapus item ini?')) return;
  allItems = allItems.filter((i) => i.id !== id);
  saveAllState();
  showToast('Item dihapus');
};

/* ==================== MODAL DETAIL ITEM ==================== */
const detailModal = document.getElementById('detail-modal');
let currentDetailId = null;

window.openItemDetail = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;

  currentDetailId = id;
  const isKoleksi = item.status === 'Koleksi';
  const fallbackImg = `https://placehold.co/600x450/e8f1ff/3b82f6?text=${encodeURIComponent(item.brand)}`;

  const imgEl = document.getElementById('detail-img');
  imgEl.src = item.image || fallbackImg;
  imgEl.onerror = () => { imgEl.src = fallbackImg; };

  const badgeEl = document.getElementById('detail-badge');
  badgeEl.textContent = item.status;
  badgeEl.className = `badge-status ${isKoleksi ? 'badge-koleksi' : 'badge-wishlist'}`;

  document.getElementById('detail-kicker').textContent = [item.brand, item.scale]
    .filter(Boolean)
    .join(' • ');

  const specGridEl = document.getElementById('detail-spec-grid');
  const priceBoxEl = document.getElementById('spec-price-box');
  const condBoxEl = document.getElementById('spec-cond-box');
  const dateBoxEl = document.getElementById('spec-date-box');

  priceBoxEl.classList.toggle('is-wishlist', !isKoleksi);
  document.getElementById('detail-price-label').textContent = isKoleksi ? 'Harga Beli' : 'Target Budget';
  document.getElementById('detail-price').textContent = formatRupiah(item.price);

  const hasCond = Boolean(item.condition);
  const hasDate = Boolean(item.buyDate && isKoleksi);

  if (hasCond) {
    document.getElementById('detail-condition').textContent = item.condition;
    condBoxEl.hidden = false;
  } else {
    condBoxEl.hidden = true;
  }

  if (hasDate) {
    document.getElementById('detail-buy-date').textContent = formatDateIndo(item.buyDate);
    dateBoxEl.hidden = false;
  } else {
    dateBoxEl.hidden = true;
  }

  specGridEl.hidden = false;
  specGridEl.classList.toggle('single-spec', (hasCond && !hasDate) || (!hasCond && hasDate));

  document.getElementById('detail-name').textContent = item.name;
  document.getElementById('detail-notes').textContent = item.notes || 'Tidak ada catatan tambahan.';

  document.getElementById('btn-detail-buy').hidden = isKoleksi;
  detailModal.hidden = false;
};

function closeItemDetail() {
  detailModal.hidden = true;
  currentDetailId = null;
}

document.getElementById('btn-close-detail').addEventListener('click', closeItemDetail);

detailModal.addEventListener('click', (e) => {
  if (e.target === detailModal) closeItemDetail();
});

document.getElementById('btn-detail-buy').addEventListener('click', () => {
  if (!currentDetailId) return;
  const id = currentDetailId;
  closeItemDetail();
  moveToKoleksi(id);
});

document.getElementById('btn-detail-edit').addEventListener('click', () => {
  if (!currentDetailId) return;
  const id = currentDetailId;
  closeItemDetail();
  editItem(id);
});

document.getElementById('btn-detail-del').addEventListener('click', () => {
  if (!currentDetailId) return;
  const id = currentDetailId;
  closeItemDetail();
  deleteItem(id);
});

/* ==================== BACKUP, RESTORE & RESET ==================== */
document.getElementById('btn-export-json').addEventListener('click', () => {
  const backupData = {
    exportedAt: new Date().toISOString(),
    brands: allBrands,
    items: allItems
  };
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `backup-koleksi-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON berhasil diunduh');
});

document.getElementById('input-import-json').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (Array.isArray(imported)) {
        allItems = imported;
      } else if (imported && Array.isArray(imported.items)) {
        allItems = imported.items;
        if (Array.isArray(imported.brands) && imported.brands.length > 0) {
          allBrands = normalizeBrands(imported.brands);
        }
      } else {
        throw new Error('Format tidak dikenali');
      }
      saveAllState();
      showToast(`Berhasil restore ${allItems.length} item!`);
    } catch (_) {
      showToast('File JSON tidak valid');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

document.getElementById('btn-reset-data').addEventListener('click', () => {
  if (!confirm('Yakin mau mengosongkan semua data koleksi & wishlist?')) return;
  allItems = [];
  allBrands = DEFAULT_BRANDS.map((b) => ({ ...b }));
  saveAllState();
  showToast('Semua data dikosongkan');
});

/* ==================== PWA INSTALL ==================== */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById('btn-install-pwa').hidden = false;
});

document.getElementById('btn-install-pwa').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById('btn-install-pwa').hidden = true;
});

initApp();