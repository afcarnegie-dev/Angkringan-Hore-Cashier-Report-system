/* ==========================================================================
   omset.js — Halaman Omset Harian
   Namespace: AH.omset
   ========================================================================== */
window.AH = window.AH || {};

AH.omset = (function () {
  var u = AH.utils;
  var MAX_ITEMS = 12;
  var MIN_ITEMS = 1;
  var itemSeq = 0;

  var els = {}; // cached DOM refs, populated in init()

  function cache() {
    els.shift = document.getElementById('omset-shift');
    els.cashier = document.getElementById('omset-cashier');
    els.tanggal = document.getElementById('omset-tanggal');
    els.cash = document.getElementById('omset-cash');
    els.qris = document.getElementById('omset-qris');
    els.cashQris = document.getElementById('omset-cash-qris');
    els.itemList = document.getElementById('omset-item-list');
    els.btnAddItem = document.getElementById('omset-btn-add-item');
    els.itemCountNote = document.getElementById('omset-item-count-note');
    els.totalBelanja = document.getElementById('omset-total-belanja');
    els.terimaCash = document.getElementById('omset-terima-cash');
    els.terimaSemua = document.getElementById('omset-terima-semua');
    els.btnSimpan = document.getElementById('omset-btn-simpan');
    els.btnPrint = document.getElementById('omset-btn-print');
    els.btnPdf = document.getElementById('omset-btn-pdf');
  }

  function itemRowHTML(rowId) {
    return (
      '<div class="item-row" data-row-id="' + rowId + '">' +
        '<input type="text" class="item-nama" placeholder="Nama Item" maxlength="40">' +
        '<input type="text" class="item-harga money-input" placeholder="Harga" inputmode="numeric">' +
        '<button type="button" class="btn-remove-item" title="Hapus item">&times;</button>' +
      '</div>'
    );
  }

  function addItemRow() {
    var rows = els.itemList.querySelectorAll('.item-row');
    if (rows.length >= MAX_ITEMS) return;
    itemSeq++;
    els.itemList.insertAdjacentHTML('beforeend', itemRowHTML(itemSeq));
    var newRow = els.itemList.lastElementChild;
    u.attachCurrencyMask(newRow.querySelector('.item-harga'), recalc);
    refreshItemControls();
  }

  function removeItemRow(rowEl) {
    var rows = els.itemList.querySelectorAll('.item-row');
    if (rows.length <= MIN_ITEMS) return;
    rowEl.remove();
    refreshItemControls();
    recalc();
  }

  function refreshItemControls() {
    var rows = els.itemList.querySelectorAll('.item-row');
    els.btnAddItem.disabled = rows.length >= MAX_ITEMS;
    els.itemCountNote.textContent = rows.length + ' / ' + MAX_ITEMS + ' item';
    rows.forEach(function (row) {
      row.querySelector('.btn-remove-item').disabled = rows.length <= MIN_ITEMS;
    });
  }

  function getItemsData() {
    var rows = els.itemList.querySelectorAll('.item-row');
    var items = [];
    rows.forEach(function (row) {
      var nama = row.querySelector('.item-nama').value.trim();
      var harga = u.parseRupiah(row.querySelector('.item-harga').value);
      items.push({ nama: nama, harga: harga });
    });
    return items;
  }

  function recalc() {
    var cash = u.parseRupiah(els.cash.value);
    var qris = u.parseRupiah(els.qris.value);
    var cashQris = cash + qris;
    var totalBelanja = getItemsData().reduce(function (acc, it) { return acc + it.harga; }, 0);
    var terimaCash = cash - totalBelanja;
    var terimaSemua = cashQris - totalBelanja;

    els.cashQris.value = u.formatRupiah(cashQris);
    els.totalBelanja.value = u.formatRupiah(totalBelanja);
    els.terimaCash.value = u.formatRupiah(terimaCash < 0 ? 0 : terimaCash);
    els.terimaSemua.value = u.formatRupiah(terimaSemua < 0 ? 0 : terimaSemua);

    els.terimaCash.classList.toggle('input-error', terimaCash < 0);
    els.terimaSemua.classList.toggle('input-error', terimaSemua < 0);
  }

  function clearFieldErrors() {
    [els.shift, els.cashier, els.cash, els.qris].forEach(function (el) {
      el.classList.remove('input-error');
    });
  }

  function validate() {
    clearFieldErrors();
    var ok = true;

    if (u.isEmpty(els.shift.value)) { els.shift.classList.add('input-error'); ok = false; }
    if (u.isEmpty(els.cashier.value)) { els.cashier.classList.add('input-error'); ok = false; }

    var cash = u.parseRupiah(els.cash.value);
    var qris = u.parseRupiah(els.qris.value);
    if (cash < 0 || qris < 0) { ok = false; }

    var items = getItemsData().filter(function (it) { return it.nama || it.harga; });
    if (items.length > 0) {
      var invalidItem = items.some(function (it) { return !it.nama || it.harga <= 0; });
      if (invalidItem) {
        u.showToast('Setiap item belanja butuh nama dan harga yang valid.', 'error');
        ok = false;
      }
    }
    // Note: an empty item list is a valid state — e.g. shift 1 with no purchases
    // because the previous day's stock is still available. Print/Simpan/PDF must
    // still work in that case.

    if (cash === 0 && qris === 0) {
      u.showToast('Isi nominal Cash atau QRIS terlebih dahulu.', 'error');
      ok = false;
    }

    if (!ok && (u.isEmpty(els.shift.value) || u.isEmpty(els.cashier.value))) {
      u.showToast('Lengkapi field Shift dan Cashier.', 'error');
    }

    return ok;
  }

  function buildRecordFromForm() {
    var cash = u.parseRupiah(els.cash.value);
    var qris = u.parseRupiah(els.qris.value);
    var items = getItemsData().filter(function (it) { return it.nama || it.harga; });
    var totalBelanja = items.reduce(function (acc, it) { return acc + it.harga; }, 0);

    return {
      tanggal: u.todayISO(),
      shift: els.shift.value,
      cashier: els.cashier.value,
      cash: cash,
      qris: qris,
      totalCashQris: cash + qris,
      items: items,
      totalBelanja: totalBelanja,
      terimaCash: Math.max(0, cash - totalBelanja),
      terimaSemua: Math.max(0, (cash + qris) - totalBelanja),
      operator: (AH.auth.getSession() || {}).displayName || '-'
    };
  }

  function resetForm() {
    els.cash.value = '';
    els.qris.value = '';
    els.itemList.innerHTML = '';
    itemSeq = 0;
    addItemRow();
    recalc();
  }

  function save() {
    if (!validate()) return;
    var record = buildRecordFromForm();
    AH.db.addRecord('omset', record).then(function () {
      u.showToast('Data berhasil disimpan', 'success');
      resetForm();
    });
  }

  function buildReceiptHTML(record) {
    function row(label, value, bold) {
      return '<div style="display:flex;justify-content:space-between;gap:6px;' + (bold ? 'font-weight:700;' : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
    }
    var divider = '<div style="border-top:1px dashed #000;margin:5px 0;"></div>';

    var itemsSection;
    if (record.items.length > 0) {
      var itemRows = record.items.map(function (it) {
        return '<div style="display:flex;justify-content:space-between;gap:6px;"><span style="flex:1;">' + u.escapeHtml(it.nama) + '</span><span>' + u.formatRupiah(it.harga) + '</span></div>';
      }).join('');
      itemsSection =
        '<div style="text-align:center;font-weight:700;">Daftar Belanja</div>' +
        itemRows +
        divider;
    } else {
      itemsSection =
        '<div style="text-align:center;font-style:italic;">Tidak ada belanja hari ini</div>' +
        divider;
    }

    return (
      '<div style="width:58mm;font-family:arial,sans-sherif;font-size:10.5px;color:#000;padding:2mm 1mm;">' +
        '<div style="text-align:center;font-size:13px;font-weight:700;">Angkringan Hore</div>' +
        '<div style="text-align:center;font-size:9.5px;">Cashier Report</div>' +
        divider +
        row('Tanggal', u.formatDateIndoFull(record.tanggal)) +
        row('Shift', u.escapeHtml(record.shift)) +
        divider +
        row('Supervisor', u.escapeHtml(AH.auth.getFixedName('supervisor'))) +
        row('Admin', u.escapeHtml(AH.auth.getFixedName('admin'))) +
        row('Cashier', u.escapeHtml(record.cashier)) +
        divider +
        row('Cash', u.formatRupiah(record.cash)) +
        row('QRIS', u.formatRupiah(record.qris)) +
        row('Cash + QRIS', u.formatRupiah(record.totalCashQris), true) +
        divider +
        itemsSection +
        row('Total Belanja', u.formatRupiah(record.totalBelanja), true) +
        row('Terima Cash', u.formatRupiah(record.terimaCash)) +
        row('Terima Semua', u.formatRupiah(record.terimaSemua)) +
      '</div>'
    );
  }

  function preparedReceiptOrNull() {
    if (!validate()) return null;
    return buildRecordFromForm();
  }

  function printNow() {
    var record = preparedReceiptOrNull();
    if (!record) return;
    document.getElementById('receipt-omset').innerHTML = buildReceiptHTML(record);
    AH.pdf.printReceipt('receipt-omset');
  }

  function pdfNow() {
    var record = preparedReceiptOrNull();
    if (!record) return;
    AH.pdf.exportReceiptPDF(buildReceiptHTML(record), 'omset-' + record.tanggal + '.pdf');
  }

  function init() {
    cache();
    els.tanggal.value = u.formatDateIndoFull(u.todayISO());
    AH.cashiers.populateSelect(els.cashier);

    u.attachCurrencyMask(els.cash, recalc);
    u.attachCurrencyMask(els.qris, recalc);

    els.itemList.innerHTML = '';
    itemSeq = 0;
    addItemRow();

    els.btnAddItem.addEventListener('click', addItemRow);
    els.itemList.addEventListener('click', function (e) {
      if (e.target.classList.contains('btn-remove-item')) {
        removeItemRow(e.target.closest('.item-row'));
      }
    });
    els.itemList.addEventListener('input', function (e) {
      if (e.target.classList.contains('item-nama')) recalc();
    });

    els.btnSimpan.addEventListener('click', save);
    els.btnPrint.addEventListener('click', printNow);
    els.btnPdf.addEventListener('click', pdfNow);

    recalc();
  }

  return { init: init };
})();
