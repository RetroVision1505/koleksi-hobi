const STORAGE_ITEMS_KEY = 'koleksi_hobi_items_v2';
const STORAGE_BRANDS_KEY = 'koleksi_hobi_brands_v2';

const DEFAULT_BRANDS = [
  'Hot Wheels',
  'Jada',
  'Majorette',
  'Mini GT',
  'Gundam',
  'Action Figure'
];

let allItems = [];
let allBrands = [...DEFAULT_BRANDS];

// 'All' | nama merek | 'Settings'
let activePage = 'All';
let activeStatus = 'Semua';
let searchQuery = '';
let deferredPrompt = null;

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
  if (activePage !== 'All' && activePage !== 'Settings' && !allBrands.includes(activePage)) {
    activePage = 'All';
  }
  renderBottomNav();
  renderBrandManagement();
  renderActivePage();
}

async function initApp() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const savedBrands = localStorage.getItem(STORAGE_BRANDS_KEY);
  if (savedBrands) {
    try {
      const parsed = JSON.parse(savedBrands);
      if (Array.isArray(parsed) && parsed.length > 0) allBrands = parsed;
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
        allBrands = data.brands;
      }
    }
  } catch (_) {
    allItems = [];
  }

  saveAllState();
}

/* ==================== ICON HELPER UNTUK NAVBAR ==================== */
function getNavIcon(pageName) {
  if (pageName === 'All') {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`;
  }
  if (pageName === 'Settings') {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  }
  const lower = pageName.toLowerCase();
  if (lower.includes('gundam') || lower.includes('figure') || lower.includes('shf') || lower.includes('blokees')) {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 7v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V7l-8-5z"/><path d="M9 11h6"/></svg>`;
  }
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>`;
}

/* ==================== BOTTOM NAVBAR & PAGE SWITCH ==================== */
function renderBottomNav() {
  const nav = document.getElementById('bottom-nav');
  const pages = ['All', ...allBrands, 'Settings'];

  nav.innerHTML = pages
    .map((page) => {
      const label = page === 'Settings' ? 'Pengaturan' : page;
      const isActive = activePage === page ? 'active' : '';
      return `
        <button type="button" class="nav-item jelly ${isActive}" data-page="${page}">
          ${getNavIcon(page)}
          <span>${label}</span>
        </button>
      `;
    })
    .join('');
}

document.getElementById('bottom-nav').addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn) return;
  activePage = btn.dataset.page;
  renderBottomNav();
  renderActivePage();
  btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

function renderActivePage() {
  const catalogSection = document.getElementById('page-catalog');
  const settingsSection = document.getElementById('page-settings');

  if (activePage === 'Settings') {
    catalogSection.hidden = true;
    settingsSection.hidden = false;
    return;
  }

  settingsSection.hidden = true;
  catalogSection.hidden = false;

  // Update Header sesuai Page (All vs Merek spesifik)
  const titleEl = document.getElementById('catalog-page-title');
  const subEl = document.getElementById('catalog-page-sub');
  if (activePage === 'All') {
    titleEl.textContent = 'Semua Koleksi';
    subEl.textContent = 'Gabungan seluruh merek & wishlist';
  } else {
    titleEl.textContent = activePage;
    subEl.textContent = `Rak koleksi & wishlist khusus ${activePage}`;
  }

  // Hitung KPI khusus Page yang sedang aktif
  const pageItems =
    activePage === 'All'
      ? allItems
      : allItems.filter((i) => i.brand === activePage);

  const owned = pageItems.filter((i) => i.status === 'Koleksi');
  const wishlist = pageItems.filter((i) => i.status === 'Wishlist');

  const totalSpent = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const totalWish = wishlist.reduce((s, i) => s + (Number(i.price) || 0), 0);

  document.getElementById('kpi-spent').textContent = formatRupiah(totalSpent);
  document.getElementById('kpi-owned-count').textContent = `${owned.length} item terkumpul`;

  document.getElementById('kpi-wishlist').textContent = formatRupiah(totalWish);
  document.getElementById('kpi-wishlist-count').textContent = `${wishlist.length} item target`;

  // Filter berdasarkan Status (Semua / Koleksi / Wishlist) + Search
  const q = searchQuery.toLowerCase().trim();
  const visibleItems = pageItems.filter((item) => {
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
  if (visibleItems.length === 0) {
    grid.innerHTML = `<div class="empty-state">Belum ada item di halaman <b>${activePage}</b>. Klik <b>+ Tambah</b> untuk mengisi.</div>`;
    return;
  }

  grid.innerHTML = visibleItems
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

/* ==================== STATUS SWITCH & SEARCH ==================== */
document.getElementById('status-switch').addEventListener('click', (e) => {
  if (!e.target.classList.contains('switch-btn')) return;
  document.querySelectorAll('.switch-btn').forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  activeStatus = e.target.dataset.status;
  renderActivePage();
});

document.getElementById('search-input').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderActivePage();
});

/* ==================== KELOLA MEREK DI PENGATURAN ==================== */
function renderBrandManagement() {
  const formChips = document.getElementById('form-brand-chips');
  formChips.innerHTML = allBrands
    .map(
      (b, idx) =>
        `<button type="button" class="chip-btn jelly ${idx === 0 ? 'active' : ''}" data-value="${b}">${b}</button>`
    )
    .join('');

  const manageList = document.getElementById('brand-manage-list');
  manageList.innerHTML = allBrands
    .map(
      (b) => `
      <span class="brand-tag">
        ${b}
        <button type="button" title="Hapus merek" onclick="removeBrand('${b.replace(/'/g, "\\'")}')">&times;</button>
      </span>
    `
    )
    .join('');
}

document.getElementById('brand-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('new-brand-input');
  const val = input.value.trim();
  if (!val) return;

  if (val.toLowerCase() === 'all' || val.toLowerCase() === 'settings' || val.toLowerCase() === 'pengaturan') {
    showToast('Nama tersebut sudah dipakai sistem');
    return;
  }

  const exists = allBrands.some((b) => b.toLowerCase() === val.toLowerCase());
  if (exists) {
    showToast('Merek sudah ada di daftar');
    return;
  }

  allBrands.push(val);
  input.value = '';
  saveAllState();
  showToast(`Page merek "${val}" ditambahkan`);
});

window.removeBrand = (brandName) => {
  if (allBrands.length <= 1) {
    showToast('Minimal harus ada 1 merek');
    return;
  }
  allBrands = allBrands.filter((b) => b !== brandName);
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
  return active ? active.dataset.value : allBrands[0];
}

document.querySelectorAll('.chip-group').forEach((group) => {
  group.addEventListener('click', (e) => {
    if (!e.target.classList.contains('chip-btn')) return;
    group.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');
  });
});

window.openAddModal = () => {
  form.reset();
  renderBrandManagement();
  document.getElementById('item-id').value = '';

  const defaultBrand = activePage !== 'All' && activePage !== 'Settings' ? activePage : allBrands[0];
  const defaultStatus = activeStatus === 'Wishlist' ? 'Wishlist' : 'Koleksi';

  document.getElementById('modal-title').textContent =
    activePage !== 'All' ? `Tambah ${activePage}` : 'Tambah Item Baru';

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
          allBrands = imported.brands;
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
  allBrands = [...DEFAULT_BRANDS];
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