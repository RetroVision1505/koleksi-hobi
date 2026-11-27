const STORAGE_KEY = 'koleksi_hobi_data_v1';
let allItems = [];
let activeStatus = 'Semua';
let activeBrand = 'Semua';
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
  setTimeout(() => toast.classList.remove('show'), 2600);
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(allItems));
  updateGlobalKPIs();
  renderCatalog();
}

async function initCatalog() {
  // Daftarkan Service Worker untuk PWA
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      allItems = JSON.parse(saved);
      updateGlobalKPIs();
      renderCatalog();
      return;
    } catch (_) {}
  }

  // Fallback load data awal dari data.json jika localStorage masih kosong
  try {
    const res = await fetch('data.json');
    allItems = await res.json();
    saveToStorage();
  } catch (err) {
    allItems = [];
    updateGlobalKPIs();
    renderCatalog();
  }
}

function updateGlobalKPIs() {
  const owned = allItems.filter((i) => i.status === 'Koleksi');
  const wishlist = allItems.filter((i) => i.status === 'Wishlist');

  const totalSpent = owned.reduce((s, i) => s + (Number(i.price) || 0), 0);
  const totalWish = wishlist.reduce((s, i) => s + (Number(i.price) || 0), 0);

  document.getElementById('total-spent').textContent = formatRupiah(totalSpent);
  document.getElementById('total-owned-count').textContent = `${owned.length} item terkumpul`;

  document.getElementById('total-wishlist').textContent = formatRupiah(totalWish);
  document.getElementById('total-wishlist-count').textContent = `${wishlist.length} item target`;
}

function renderCatalog() {
  const grid = document.getElementById('catalog-grid');
  const q = searchQuery.toLowerCase().trim();

  const filtered = allItems.filter((item) => {
    const matchStatus = activeStatus === 'Semua' || item.status === activeStatus;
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
  document.getElementById('visible-count').textContent = `${filtered.length} Item`;
  document.getElementById('visible-subtotal').textContent = `Subtotal: ${formatRupiah(subtotal)}`;

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty-state">Belum ada item di kategori ini. Klik "Tambah Item" untuk mulai mencatat.</div>';
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const badgeClass = item.status === 'Koleksi' ? 'badge-koleksi' : 'badge-wishlist';
      const fallbackImg = `https://placehold.co/400x300/e8f1ff/3b82f6?text=${encodeURIComponent(item.brand)}`;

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

// Modal & Form Logic
const modal = document.getElementById('item-modal');
const form = document.getElementById('item-form');

function setChipValue(groupId, value) {
  document.querySelectorAll(`#${groupId} .chip-btn`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.value === value);
  });
}

function getChipValue(groupId) {
  const active = document.querySelector(`#${groupId} .chip-btn.active`);
  return active ? active.dataset.value : '';
}

document.querySelectorAll('.chip-group').forEach((group) => {
  group.addEventListener('click', (e) => {
    if (!e.target.classList.contains('chip-btn')) return;
    group.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
    e.target.classList.add('active');
  });
});

document.getElementById('btn-open-modal').addEventListener('click', () => {
  form.reset();
  document.getElementById('item-id').value = '';
  document.getElementById('modal-title').textContent = 'Tambah Item Baru';
  setChipValue('form-brand-chips', 'Hot Wheels');
  setChipValue('form-status-chips', 'Koleksi');
  modal.hidden = false;
});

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
    showToast('Item berhasil diperbarui');
  } else {
    allItems.unshift(payload);
    showToast('Item berhasil ditambahkan');
  }

  saveToStorage();
  modal.hidden = true;
});

window.editItem = (id) => {
  const item = allItems.find((i) => i.id === id);
  if (!item) return;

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

window.deleteItem = (id) => {
  allItems = allItems.filter((i) => i.id !== id);
  saveToStorage();
  showToast('Item dihapus');
};

// Backup & Restore JSON
document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(allItems, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `backup-koleksi-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('File backup JSON berhasil diunduh');
});

document.getElementById('input-import-json').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (!Array.isArray(imported)) throw new Error('Format tidak valid');
      allItems = imported;
      saveToStorage();
      showToast(`Berhasil restore ${imported.length} item!`);
    } catch (_) {
      showToast('File JSON tidak valid');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

// Filter & Search
document.getElementById('status-tabs').addEventListener('click', (e) => {
  if (!e.target.classList.contains('tab-btn')) return;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  activeStatus = e.target.dataset.status;
  renderCatalog();
});

document.getElementById('brand-pills').addEventListener('click', (e) => {
  if (!e.target.classList.contains('pill-btn')) return;
  document.querySelectorAll('.pill-btn').forEach((b) => b.classList.remove('active'));
  e.target.classList.add('active');
  activeBrand = e.target.dataset.brand;
  renderCatalog();
});

document.getElementById('search-input').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderCatalog();
});

// PWA Install Prompt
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

initCatalog();