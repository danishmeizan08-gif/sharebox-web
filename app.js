/* SHAREBOX frontend. Set the deployed Apps Script web-app URL below. */
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxTbdZJ5n0LmdQuA1oLL9SeNeLDXw4uQF7AlfcwZ_5NYKslJxypAhw8g2pIbSeFNWns5A/exec';
const PICKUP_LOCATION = 'GKU 1, Lantai dasar';

const sampleItems = [
  {id:'SAMPLE-1',name:'Contoh Buku Referensi',category:'Buku',description:'Contoh tampilan katalog. Ganti dengan data barang dari Google Sheets.',condition:'Baik',photoUrl:'',status:'Tersedia'},
  {id:'SAMPLE-2',name:'Contoh Alat Tulis',category:'Alat tulis',description:'Barang contoh untuk melihat tampilan kartu katalog.',condition:'Sangat baik',photoUrl:'',status:'Tersedia'},
  {id:'SAMPLE-3',name:'Contoh Kalkulator',category:'Alat praktikum',description:'Hapus data contoh setelah katalog Google Sheets terhubung.',condition:'Cukup, masih berfungsi',photoUrl:'',status:'Tersedia'}
];

const grid = document.getElementById('catalog-grid');
const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');
let catalogItems = [];
let pendingTakeId = null;

function escapeHtml(value='') {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function renderCatalog() {
  const term = searchInput.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const filtered = catalogItems.filter(item => {
    const matchesTerm = `${item.name||''} ${item.description||''}`.toLowerCase().includes(term);
    const matchesCategory = category === 'Semua' || item.category === category;
    return matchesTerm && matchesCategory;
  });
  document.getElementById('item-count').textContent = `${filtered.length} barang tersedia`;
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state">Belum ada barang yang cocok. Coba kata kunci atau kategori lain.</div>';
    return;
  }
  grid.innerHTML = filtered.map(item => {
    const image = item.photoUrl ? `<img src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.parentElement.textContent='✳'">` : '✳';
    const disabled = pendingTakeId === item.id;
    return `<article class="item-card"><div class="item-image">${image}</div><div class="item-info"><span class="item-category">${escapeHtml(item.category||'Lainnya')}</span><h3>${escapeHtml(item.name||'Barang tanpa nama')}</h3><p>${escapeHtml(item.description||'Tidak ada deskripsi tambahan.')}</p><div class="item-meta"><span>${escapeHtml(item.condition||'Kondisi belum dicantumkan')}</span><span class="condition-pill">Tersedia</span></div><div class="pickup-card-location">Lokasi pengambilan: <strong>${PICKUP_LOCATION}</strong></div><button class="button button-dark take-button" type="button" data-take-id="${escapeHtml(item.id)}" ${disabled ? 'disabled' : ''}>${disabled ? 'Memproses...' : 'Saya Sudah Mengambil'}</button></div></article>`;
  }).join('');
}
function fetchCatalog(onLoaded) {
  if (!APPS_SCRIPT_URL.startsWith('https://script.google.com/')) {
    catalogItems = sampleItems;
    renderCatalog();
    if (onLoaded) onLoaded(catalogItems);
    return;
  }
  const callbackName = `shareboxCatalog_${Date.now()}_${Math.floor(Math.random()*10000)}`;
  let finished = false;
  const script = document.createElement('script');
  const cleanup = () => { if (finished) return; finished = true; delete window[callbackName]; script.remove(); };
  window[callbackName] = data => {
    catalogItems = Array.isArray(data) ? data : [];
    renderCatalog();
    if (onLoaded) onLoaded(catalogItems);
    cleanup();
  };
  script.src = `${APPS_SCRIPT_URL}?action=catalog&callback=${callbackName}`;
  script.onerror = () => {
    cleanup();
    if (onLoaded) onLoaded(null);
    grid.innerHTML = '<div class="empty-state">Katalog belum dapat dimuat. Silakan coba beberapa saat lagi.</div>';
    document.getElementById('item-count').textContent = 'Katalog belum terhubung';
  };
  document.body.appendChild(script);
}
function loadCatalog() { fetchCatalog(); }

function sendPost(data) {
  const frame = document.getElementById('submit-frame');
  const postForm = document.createElement('form');
  postForm.method = 'POST';
  postForm.action = APPS_SCRIPT_URL;
  postForm.target = frame.name;
  for (const [key,value] of Object.entries(data)) {
    const input = document.createElement('input');
    input.type = 'hidden'; input.name = key; input.value = value;
    postForm.appendChild(input);
  }
  document.body.appendChild(postForm);
  postForm.submit();
  postForm.remove();
}

grid.addEventListener('click', event => {
  const button = event.target.closest('[data-take-id]');
  if (!button) return;
  const itemId = button.dataset.takeId;
  if (!itemId || itemId.startsWith('SAMPLE-')) {
    window.alert('Fitur pengambilan aktif setelah katalog Google Sheets terhubung.');
    return;
  }
  const item = catalogItems.find(entry => String(entry.id) === String(itemId));
  if (!item) return;
  const confirmed = window.confirm(`Apakah kamu yakin sudah mengambil "${item.name}" dari Sharing Box di ${PICKUP_LOCATION}? Setelah dikonfirmasi, barang akan dihapus dari katalog tersedia.`);
  if (!confirmed) return;

  pendingTakeId = itemId;
  renderCatalog();
  sendPost({action:'takeItem', itemId});
  // Verifikasi perubahan dengan membaca ulang katalog dari server.
  window.setTimeout(() => {
    fetchCatalog(items => {
      pendingTakeId = null;
      if (!items) {
        window.alert('Permintaan sudah dikirim, tetapi statusnya belum dapat diverifikasi. Silakan muat ulang katalog beberapa saat lagi.');
        return;
      }
      const stillAvailable = items.some(entry => String(entry.id) === String(itemId));
      if (stillAvailable) {
        window.alert('Barang belum berhasil ditandai. Silakan coba lagi.');
      } else {
        window.alert('Terima kasih! Barang berhasil ditandai sebagai sudah diambil.');
      }
      renderCatalog();
    });
  }, 1800);
});

searchInput.addEventListener('input', renderCatalog);
categoryFilter.addEventListener('change', renderCatalog);

const form = document.getElementById('donation-form');
const message = document.getElementById('form-message');
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!APPS_SCRIPT_URL.startsWith('https://script.google.com/')) {
    message.className = 'form-message error';
    message.textContent = 'Formulir belum aktif karena Google Sheets belum dihubungkan. Hubungi pengelola atau coba setelah konfigurasi selesai.';
    return;
  }
  const data = Object.fromEntries(new FormData(form).entries());
  data.action = 'submit';
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = 'Mengirim...';
  message.className = 'form-message';
  message.textContent = 'Mengirim formulir...';
  sendPost(data);
  window.setTimeout(() => {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Kirim formulir <span>↗</span>';
    message.className = 'form-message success';
    message.textContent = 'Formulir telah dikirim. Barang langsung masuk katalog sebagai Tersedia. Jangan lupa bawa barang ke Sharing Box di GKU 1, Lantai dasar.';
    form.reset();
    loadCatalog();
  }, 1800);
});

loadCatalog();
