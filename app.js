/* SHAREBOX frontend. Set the deployed Apps Script web-app URL below. */
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxTbdZJ5n0LmdQuA1oLL9SeNeLDXw4uQF7AlfcwZ_5NYKslJxypAhw8g2pIbSeFNWns5A/exec';

const sampleItems = [
  {name:'Contoh Buku Referensi',category:'Buku',description:'Contoh tampilan katalog. Ganti dengan data barang dari Google Sheets.',condition:'Baik',photoUrl:'',status:'Tersedia'},
  {name:'Contoh Alat Tulis',category:'Alat tulis',description:'Barang contoh untuk melihat tampilan kartu katalog.',condition:'Sangat baik',photoUrl:'',status:'Tersedia'},
  {name:'Contoh Kalkulator',category:'Alat praktikum',description:'Hapus data contoh setelah katalog Google Sheets terhubung.',condition:'Cukup, masih berfungsi',photoUrl:'',status:'Tersedia'}
];

const grid = document.getElementById('catalog-grid');
const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');
let catalogItems = [];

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
  document.getElementById('item-count').textContent = `${filtered.length} barang ditampilkan`;
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state">Belum ada barang yang cocok. Coba kata kunci atau kategori lain.</div>';
    return;
  }
  grid.innerHTML = filtered.map(item => {
    const image = item.photoUrl ? `<img src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.parentElement.textContent='✳'">` : '✳';
    return `<article class="item-card"><div class="item-image">${image}</div><div class="item-info"><span class="item-category">${escapeHtml(item.category||'Lainnya')}</span><h3>${escapeHtml(item.name||'Barang tanpa nama')}</h3><p>${escapeHtml(item.description||'Tidak ada deskripsi tambahan.')}</p><div class="item-meta"><span>${escapeHtml(item.condition||'Kondisi belum dicantumkan')}</span><span class="condition-pill">${escapeHtml(item.status||'Tersedia')}</span></div></div></article>`;
  }).join('');
}
function loadCatalog() {
  if (!APPS_SCRIPT_URL.startsWith('https://script.google.com/')) {
    catalogItems = sampleItems;
    renderCatalog();
    return;
  }
  const callbackName = `shareboxCatalog_${Date.now()}`;
  window[callbackName] = data => {
    catalogItems = Array.isArray(data) ? data : [];
    renderCatalog();
    delete window[callbackName];
    script.remove();
  };
  const script = document.createElement('script');
  script.src = `${APPS_SCRIPT_URL}?action=catalog&callback=${callbackName}`;
  script.onerror = () => {
    grid.innerHTML = '<div class="empty-state">Katalog belum dapat dimuat. Silakan coba beberapa saat lagi.</div>';
    document.getElementById('item-count').textContent = 'Katalog belum terhubung';
    delete window[callbackName];
  };
  document.body.appendChild(script);
}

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
  const params = new URLSearchParams(data);
  const frame = document.getElementById('submit-frame');
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = 'Mengirim...';
  message.className = 'form-message';
  message.textContent = 'Mengirim formulir...';
  const submitForm = document.createElement('form');
  submitForm.method = 'POST';
  submitForm.action = APPS_SCRIPT_URL;
  submitForm.target = frame.name;
  for (const [key,value] of params.entries()) {
    const input = document.createElement('input');
    input.type = 'hidden'; input.name = key; input.value = value;
    submitForm.appendChild(input);
  }
  document.body.appendChild(submitForm);
  submitForm.submit();
  submitForm.remove();
  window.setTimeout(() => {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Kirim formulir <span>↗</span>';
    message.className = 'form-message success';
    message.textContent = 'Pengiriman formulir telah dilakukan. Silakan tetap bawa barang ke Sharing Box dan konfirmasi kepada pengelola bahwa data sudah tercatat.';
    form.reset();
  }, 1800);
});

loadCatalog();
