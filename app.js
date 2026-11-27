const STORAGE_ITEMS_KEY = 'koleksi_hobi_items_v2';
const STORAGE_BRANDS_KEY = 'koleksi_hobi_brands_v2';
const STORAGE_THEME_KEY = 'koleksi_hobi_theme_v1';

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
let searchQuery = '';
let deferredPrompt = null;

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

function saveAllState() {
  localStorage.setItem(STORAGE_ITEMS_KEY, JSON.stringify(allItems));
  localStorage.setItem(STORAGE_BRANDS_KEY, JSON.stringify(allBrands));
  refreshAllViews();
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

  const savedBrands = localStorage.getItem(STORAGE_BRANDS_KEY);
  if (savedBrands) {
    try {
      const parsed = JSON.parse(savedBrands);
      if (Array.isArray(parsed) && parsed.length > 0) {
        allBrands = normalizeBrands(parsed);
      }
    } catch (_) {}
  }

  const savedItems = localStorage.getItem(STORAGE_ITEMS_KEY);
  if (savedItems) {
    try {
      allItems = JSON.parse(savedItems);
      refreshAllViews();
      return;
    } catch (_) {}
  }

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

  saveAllState();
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
    </button>
  `;

  const brandTilesHtml = allBrands
    .map((brandObj, idx) => {
      const palette = TILE_PASTELS[idx % TILE_PASTELS.length];
      return `
        <button type="button" class="brand-tile jelly jelly-hover" onclick="openBrandDetail('${brandObj.name.replace(/'/g, "\\'")}')">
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
  searchQuery = '';
  document.getElementById('search-input').value = '';
  document.querySelectorAll('.switch-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.status === 'Semua');
  });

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
  const visible = brandItems.filter((item) => {
    const matchStatus = activeStatus === 'Semua' || item.status === activeStatus;
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      (item.scale && item.scale.toLowerCase().includes(q)) ||
      (item.notes && item.notes.toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });

  const grid = document.getElementById('catalog-grid');
  if (visible.length === 0) {
    grid.innerHTML = `<div class="empty-state">Belum ada item di <b>${isAll ? 'Semua Koleksi' : selectedBrandPage}</b>. Klik <b>+ Tambah</b> untuk mengisi.</div>`;
    return;
  }

  grid.innerHTML = visible
    .map((item) => {
      const isKoleksi = item.status === 'Koleksi';
      const badgeClass = isKoleksi ? 'badge-koleksi' : 'badge-wishlist';
      const fallbackImg = `https://placehold.co/400x300/e8f1ff/3b82f6?text=${encodeURIComponent(item.brand)}`;
      const moveBtn = !isKoleksi
        ? `<button class="mini-btn mini-buy jelly" title="Pindah ke Koleksi" onclick="moveToKoleksi('${item.id}')">Kebeli</button>`
        : '';

      return `
        <article class="item-card jelly-hover">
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
            <p class="item-notes">${item.notes || ''}</p>
            <div class="item-footer">
              <div class="item-price">${formatRupiah(item.price)}</div>
              <div class="card-actions">
                ${moveBtn}
                <button class="mini-btn mini-edit jelly" onclick="editItem('${item.id}')">Edit</button>
                <button class="mini-btn mini-del jelly" onclick="deleteItem('${item.id}')">Hapus</button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

document.getElementById('status-switch').addEventListener('click', (e) => {
  if (!e.target.classList.contains('switch-btn')) return;
  document.querySelectorAll('.switch-btn').forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  activeStatus = e.target.dataset.status;
  renderBrandDetail();
});

document.getElementById('search-input').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderBrandDetail();
});

/* ==================== PAGE RINCIAN KELUAR DUIT ==================== */
function renderExpensesPage() {
  const owned = allItems.filter((i) => i.status === 'Koleksi');
  const total = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const avg = owned.length > 0 ? Math.round(total / owned.length) : 0;

  const brandTotals = {};
  owned.forEach((item) => {
    brandTotals[item.brand] = (brandTotals[item.brand] || 0) + (Number(item.price) || 0);
  });

  const sortedBrands = Object.entries(brandTotals).sort((a, b) => b[1] - a[1]);
  const topBrand = sortedBrands.length > 0 ? sortedBrands[0][0] : '-';

  document.getElementById('exp-total').textContent = formatRupiah(total);
  document.getElementById('exp-count').textContent = `${owned.length} item dibeli`;
  document.getElementById('exp-avg').textContent = formatRupiah(avg);
  document.getElementById('exp-top-brand').textContent = `Terbanyak: ${topBrand}`;

  const breakdownEl = document.getElementById('expense-breakdown');
  if (sortedBrands.length === 0) {
    breakdownEl.innerHTML = `<p class="settings-desc">Belum ada catatan pengeluaran.</p>`;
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
    historyEl.innerHTML = `<p class="settings-desc">Belum ada item berstatus Koleksi.</p>`;
  } else {
    const sortedItems = [...owned].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    historyEl.innerHTML = sortedItems
      .map(
        (item) => `
        <div class="expense-item-row">
          <div class="expense-item-info">
            <strong>${item.name}</strong>
            <span>${item.brand} ${item.scale ? '• ' + item.scale : ''}</span>
          </div>
          <div class="expense-item-price">${formatRupiah(item.price)}</div>
        </div>
      `
      )
      .join('');
  }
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

document.querySelectorAll('.chip-group').forEach((group) => {
  group.addEventListener('click', (e) => {
    if (!e.target.classList.contains('chip-btn')) return;
    group.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');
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

  const defaultBrand =
    selectedBrandPage && selectedBrandPage !== 'All' ? selectedBrandPage : allBrands[0].name;
  const defaultStatus = activeStatus === 'Wishlist' ? 'Wishlist' : 'Koleksi';

  document.getElementById('modal-title').textContent =
    selectedBrandPage && selectedBrandPage !== 'All'
      ? `Tambah ${selectedBrandPage}`
      : 'Tambah Item Baru';

  setChipValue('form-brand-chips', defaultBrand);
  setChipValue('form-status-chips', defaultStatus);
  modal.hidden = false;
};

document.getElementById('btn-close-modal').addEventListener('click', () => {
  modal.hidden = true;
});

modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.hidden = true;
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('item-id').value;
  const payload = {
    id: id || 'item-' + Date.now(),
    name: document.getElementById('item-name').value.trim(),
    brand: getChipValue('form-brand-chips'),
    status: getChipValue('form-status-chips'),
    scale: document.getElementById('item-scale').value.trim(),
    price: Number(document.getElementById('item-price').value) || 0,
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

  saveAllState();
  modal.hidden = true;
});

window.editItem = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;

  renderBrandManagement();
  document.getElementById('item-id').value = item.id;
  document.getElementById('item-name').value = item.name;
  document.getElementById('item-scale').value = item.scale || '';
  document.getElementById('item-price').value = item.price || 0;
  document.getElementById('item-image').value = item.image || '';
  updateImagePreview(item.image || '');
  document.getElementById('item-notes').value = item.notes || '';
  setChipValue('form-brand-chips', item.brand);
  setChipValue('form-status-chips', item.status);

  document.getElementById('modal-title').textContent = 'Edit Item';
  modal.hidden = false;
};

window.moveToKoleksi = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;
  item.status = 'Koleksi';
  saveAllState();
  showToast(`"${item.name}" dipindah ke Koleksi!`);
};

window.deleteItem = (id) => {
  allItems = allItems.filter((i) => i.id !== id);
  saveAllState();
  showToast('Item dihapus');
};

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