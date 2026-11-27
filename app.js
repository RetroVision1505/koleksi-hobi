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

let brandFilterKoleksi = 'Semua';
let brandFilterWishlist = 'Semua';
let searchKoleksi = '';
let searchWishlist = '';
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
  renderBrandUI();
  updateGlobalKPIs();
  renderSection('Koleksi');
  renderSection('Wishlist');
}

async function initApp() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Load Merek
  const savedBrands = localStorage.getItem(STORAGE_BRANDS_KEY);
  if (savedBrands) {
    try {
      const parsed = JSON.parse(savedBrands);
      if (Array.isArray(parsed) && parsed.length > 0) allBrands = parsed;
    } catch (_) {}
  }

  // Load Item
  const savedItems = localStorage.getItem(STORAGE_ITEMS_KEY);
  if (savedItems) {
    try {
      allItems = JSON.parse(savedItems);
      refreshAllViews();
      return;
    } catch (_) {}
  }

  // Fallback load dari data.json (jika ada isi awal)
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

/* ==================== NAVIGASI PAGE ==================== */
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.target;

    document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
    btn.classList.add('active');

    document.querySelectorAll('.app-page').forEach((page) => {
      page.hidden = page.id !== targetId;
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

/* ==================== RENDER MEREK DINAMIS ==================== */
function renderBrandUI() {
  // 1. Pills di Page Koleksi
  const pillsKoleksi = document.getElementById('pills-koleksi');
  if (!allBrands.includes(brandFilterKoleksi)) brandFilterKoleksi = 'Semua';
  pillsKoleksi.innerHTML = ['Semua', ...allBrands]
    .map(
      (b) =>
        `<button class="pill-btn jelly ${brandFilterKoleksi === b ? 'active' : ''}" data-brand="${b}">${b === 'Semua' ? 'Semua Merek' : b}</button>`
    )
    .join('');

  // 2. Pills di Page Wishlist
  const pillsWishlist = document.getElementById('pills-wishlist');
  if (!allBrands.includes(brandFilterWishlist)) brandFilterWishlist = 'Semua';
  pillsWishlist.innerHTML = ['Semua', ...allBrands]
    .map(
      (b) =>
        `<button class="pill-btn jelly ${brandFilterWishlist === b ? 'active' : ''}" data-brand="${b}">${b === 'Semua' ? 'Semua Merek' : b}</button>`
    )
    .join('');

  // 3. Chip pilihan merek di Modal Tambah/Edit
  const formChips = document.getElementById('form-brand-chips');
  formChips.innerHTML = allBrands
    .map(
      (b, idx) =>
        `<button type="button" class="chip-btn jelly ${idx === 0 ? 'active' : ''}" data-value="${b}">${b}</button>`
    )
    .join('');

  // 4. Daftar kelola merek di Page Pengaturan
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

document.getElementById('pills-koleksi').addEventListener('click', (e) => {
  if (!e.target.classList.contains('pill-btn')) return;
  brandFilterKoleksi = e.target.dataset.brand;
  renderBrandUI();
  renderSection('Koleksi');
});

document.getElementById('pills-wishlist').addEventListener('click', (e) => {
  if (!e.target.classList.contains('pill-btn')) return;
  brandFilterWishlist = e.target.dataset.brand;
  renderBrandUI();
  renderSection('Wishlist');
});

// Tambah & Hapus Merek di Pengaturan
document.getElementById('brand-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('new-brand-input');
  const val = input.value.trim();
  if (!val) return;

  const exists = allBrands.some((b) => b.toLowerCase() === val.toLowerCase());
  if (exists) {
    showToast('Merek sudah ada di daftar');
    return;
  }

  allBrands.push(val);
  input.value = '';
  saveAllState();
  showToast(`Merek "${val}" ditambahkan`);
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

/* ==================== KPI & CATALOG RENDER ==================== */
function updateGlobalKPIs() {
  const owned = allItems.filter((i) => i.status === 'Koleksi');
  const wishlist = allItems.filter((i) => i.status === 'Wishlist');

  const totalSpent = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const totalWish = wishlist.reduce((s, i) => s + (Number(i.price) || 0), 0);

  document.getElementById('kpi-spent').textContent = formatRupiah(totalSpent);
  document.getElementById('kpi-owned-count').textContent = `${owned.length} item terkumpul`;

  document.getElementById('kpi-wishlist').textContent = formatRupiah(totalWish);
  document.getElementById('kpi-wishlist-count').textContent = `${wishlist.length} item target`;
}

function renderSection(statusType) {
  const isKoleksi = statusType === 'Koleksi';
  const grid = document.getElementById(isKoleksi ? 'grid-koleksi' : 'grid-wishlist');
  const activeBrand = isKoleksi ? brandFilterKoleksi : brandFilterWishlist;
  const q = (isKoleksi ? searchKoleksi : searchWishlist).toLowerCase().trim();

  const filtered = allItems.filter((item) => {
    const matchStatus = item.status === statusType;
    const matchBrand = activeBrand === 'Semua' || item.brand === activeBrand;
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      (item.scale && item.scale.toLowerCase().includes(q)) ||
      (item.notes && item.notes.toLowerCase().includes(q));
    return matchStatus && matchBrand && matchQuery;
  });

  const subtotal = filtered.reduce((s, i) => s + (Number(i.price) || 0), 0);
  document.getElementById(isKoleksi ? 'kpi-koleksi-visible' : 'kpi-wish-visible').textContent = `${filtered.length} Item`;
  document.getElementById(isKoleksi ? 'kpi-koleksi-sub' : 'kpi-wish-sub').textContent = `Subtotal: ${formatRupiah(subtotal)}`;

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">Belum ada item di ${statusType}. Klik tombol <b>+ Tambah</b> di atas untuk mulai mengisi.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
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

document.getElementById('search-koleksi').addEventListener('input', (e) => {
  searchKoleksi = e.target.value;
  renderSection('Koleksi');
});

document.getElementById('search-wishlist').addEventListener('input', (e) => {
  searchWishlist = e.target.value;
  renderSection('Wishlist');
});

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

window.openAddModal = (defaultStatus = 'Koleksi') => {
  form.reset();
  renderBrandUI();
  document.getElementById('item-id').value = '';
  document.getElementById('modal-title').textContent = `Tambah ke ${defaultStatus}`;
  setChipValue('form-brand-chips', allBrands[0]);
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
    showToast(`Ditambahkan ke ${payload.status}`);
  }

  saveAllState();
  modal.hidden = true;
});

window.editItem = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;

  renderBrandUI();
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