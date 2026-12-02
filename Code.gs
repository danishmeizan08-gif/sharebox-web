/* SHAREBOX Google Apps Script backend
 * Spreadsheet tabs: Form Donasi, Katalog Barang
 * Deploy as Web app: Execute as Me; access: Anyone.
 */
const CONFIG = {
  SPREADSHEET_ID: 'PASTE_YOUR_GOOGLE_SHEET_ID_HERE',
  SUBMISSIONS_SHEET: 'Form Donasi',
  CATALOG_SHEET: 'Katalog Barang'
};

function setupShareboxSheets() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let submissions = ss.getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  if (!submissions) submissions = ss.insertSheet(CONFIG.SUBMISSIONS_SHEET);
  let catalog = ss.getSheetByName(CONFIG.CATALOG_SHEET);
  if (!catalog) catalog = ss.insertSheet(CONFIG.CATALOG_SHEET);
  if (submissions.getLastRow() === 0) submissions.appendRow(['Waktu masuk','Nama barang','Kategori','Kondisi','Deskripsi & kelengkapan','Link foto','Nama donatur','Kontak donatur','Status pemeriksaan']);
  if (catalog.getLastRow() === 0) catalog.appendRow(['ID','Nama barang','Kategori','Deskripsi','Kondisi','Link foto','Status','Tanggal diperbarui']);
  submissions.setFrozenRows(1);
  catalog.setFrozenRows(1);
}

function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';
  if (action !== 'catalog') return ContentService.createTextOutput('SHAREBOX API aktif.');
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.CATALOG_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return jsonp_(e, []);
  const values = sheet.getDataRange().getDisplayValues();
  const headers = values.shift();
  const rows = values.map(row => Object.fromEntries(headers.map((header,index) => [header,row[index]])));
  // Website hanya menampilkan barang yang masih tersedia.
  const items = rows.filter(row => String(row['Status'] || '').trim().toLowerCase() === 'tersedia').map(row => ({
    id: row['ID'], name: row['Nama barang'], category: row['Kategori'], description: row['Deskripsi'],
    condition: row['Kondisi'], photoUrl: row['Link foto'], status: row['Status']
  }));
  return jsonp_(e, items);
}

function doPost(e) {
  const p = e && e.parameter ? e.parameter : {};
  if (p.action === 'takeItem') return takeItem_(p.itemId);
  if (p.action !== 'submit') return ContentService.createTextOutput('Permintaan tidak dikenali.');
  const required = ['itemName','category','condition','donorName','donorContact'];
  if (required.some(key => !String(p[key] || '').trim())) return ContentService.createTextOutput('Data wajib belum lengkap.');
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sheet = ss.getSheetByName(CONFIG.SUBMISSIONS_SHEET);
  if (!sheet) throw new Error('Sheet Form Donasi belum tersedia. Jalankan setupShareboxSheets terlebih dahulu.');
  const submittedAt = new Date();
  const itemName = clean_(p.itemName);
  const category = clean_(p.category);
  const condition = clean_(p.condition);
  const description = clean_(p.description);
  const photoUrl = clean_(p.photoUrl);
  // Data lengkap donatur hanya disimpan di sheet internal Form Donasi.
  sheet.appendRow([submittedAt, itemName, category, condition, description, photoUrl, clean_(p.donorName), clean_(p.donorContact), 'Tercatat']);

  // Formulir langsung membuat entri katalog berstatus Tersedia.
  const catalog = ss.getSheetByName(CONFIG.CATALOG_SHEET);
  if (!catalog) throw new Error('Sheet Katalog Barang belum tersedia. Jalankan setupShareboxSheets terlebih dahulu.');
  const itemId = 'SB-' + Utilities.formatDate(submittedAt, Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Utilities.getUuid().slice(0, 6);
  catalog.appendRow([itemId, itemName, category, description, condition, photoUrl, 'Tersedia', submittedAt]);
  return ContentService.createTextOutput('OK');
}

function takeItem_(itemId) {
  if (!itemId) return ContentService.createTextOutput('ID barang tidak ditemukan.');
  // Kunci mencegah dua penerima mengubah barang yang sama secara bersamaan.
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(CONFIG.CATALOG_SHEET);
    if (!sheet || sheet.getLastRow() < 2) return ContentService.createTextOutput('Barang tidak ditemukan.');
    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(String);
    const idCol = headers.indexOf('ID') + 1;
    const statusCol = headers.indexOf('Status') + 1;
    const updatedCol = headers.indexOf('Tanggal diperbarui') + 1;
    if (!idCol || !statusCol) return ContentService.createTextOutput('Struktur katalog tidak sesuai.');
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idCol - 1]) === String(itemId)) {
        if (String(values[i][statusCol - 1]).trim().toLowerCase() !== 'tersedia') {
          return ContentService.createTextOutput('Barang sudah diambil atau tidak tersedia.');
        }
        sheet.getRange(i + 1, statusCol).setValue('Sudah diambil');
        if (updatedCol) sheet.getRange(i + 1, updatedCol).setValue(new Date());
        return ContentService.createTextOutput('OK');
      }
    }
    return ContentService.createTextOutput('Barang tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function jsonp_(e, data) {
  const callback = String((e && e.parameter && e.parameter.callback) || '');
  const safeCallback = /^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback) ? callback : '';
  if (!safeCallback) return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  return ContentService.createTextOutput(`${safeCallback}(${JSON.stringify(data)});`).setMimeType(ContentService.MimeType.JAVASCRIPT);
}
function clean_(value) { return String(value || '').trim().slice(0, 1000); }
