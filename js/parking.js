/* ==========================================================================
   parking.js — Halaman Parking Report
   Namespace: AH.parking
   ========================================================================== */
window.AH = window.AH || {};

AH.parking = (function () {
  var u = AH.utils;
  var els = {};

  function cache() {
    els.tanggal = document.getElementById('parking-tanggal');
    els.cashier = document.getElementById('parking-cashier');
    els.total = document.getElementById('parking-total');
    els.btnSimpan = document.getElementById('parking-btn-simpan');
    els.btnPrint = document.getElementById('parking-btn-print');
    els.btnPdf = document.getElementById('parking-btn-pdf');
    els.trackList = document.getElementById('parking-track-record');
  }

  function clearErrors() {
    els.cashier.classList.remove('input-error');
    els.total.classList.remove('input-error');
  }

  function validate() {
    clearErrors();
    var ok = true;
    if (u.isEmpty(els.cashier.value)) { els.cashier.classList.add('input-error'); ok = false; }
    var total = u.parseRupiah(els.total.value);
    if (total <= 0) {
      els.total.classList.add('input-error');
      u.showToast('Total Parking harus lebih dari 0.', 'error');
      ok = false;
    }
    if (!ok && u.isEmpty(els.cashier.value)) {
      u.showToast('Pilih Cashier terlebih dahulu.', 'error');
    }
    return ok;
  }

  function buildRecord() {
    return {
      tanggal: u.todayISO(),
      jam: u.nowTimeHHMM(),
      cashier: els.cashier.value,
      totalParking: u.parseRupiah(els.total.value),
      operator: (AH.auth.getSession() || {}).displayName || '-'
    };
  }

  function resetForm() {
    els.total.value = '';
  }

  function save() {
    if (!validate()) return;
    var record = buildRecord();
    AH.db.addRecord('parking', record).then(function () {
      u.showToast('Data berhasil disimpan', 'success');
      resetForm();
    });
  }

  function renderTrackRecord() {
    AH.db.getAllRecords('parking').then(function (records) {
      records.sort(function (a, b) { return b.id - a.id; });
      var top = records.slice(0, 8);

      if (top.length === 0) {
        els.trackList.innerHTML = '<div class="track-empty">Belum ada transaksi.</div>';
        return;
      }

      els.trackList.innerHTML = top.map(function (r) {
        return (
          '<div class="track-record-row">' +
            '<span>' + u.formatDateShortWithDay(r.tanggal) + '</span>' +
            '<span>' + (r.jam || '-') + '</span>' +
            '<span>' + u.escapeHtml(r.cashier) + '</span>' +
            '<span class="tr-money">' + u.formatRupiah(r.totalParking) + '</span>' +
          '</div>'
        );
      }).join('');
    });
  }

  function buildReceiptHTML(record) {
    function row(label, value, bold) {
      return '<div style="display:flex;justify-content:space-between;gap:6px;' + (bold ? 'font-weight:700;' : '') + '"><span>' + label + '</span><span>' + value + '</span></div>';
    }
    var divider = '<div style="border-top:1px dashed #000;margin:5px 0;"></div>';

    return (
      '<div style="width:58mm;font-family:arial,sans-sherif;font-size:10.5px;color:#000;padding:2mm 1mm;">' +
        '<div style="text-align:center;font-size:13px;font-weight:700;">Angkringan Hore</div>' +
        '<div style="text-align:center;font-size:9.5px;">Parking Report</div>' +
        divider +
        row('Tanggal', u.formatDateIndoFull(record.tanggal)) +
        divider +
        row('Supervisor', u.escapeHtml(AH.auth.getFixedName('supervisor'))) +
        row('Admin', u.escapeHtml(AH.auth.getFixedName('admin'))) +
        row('Cashier', u.escapeHtml(record.cashier)) +
        divider +
        row('Total Parking', u.formatRupiah(record.totalParking), true) +
      '</div>'
    );
  }

  function printNow() {
    if (!validate()) return;
    document.getElementById('receipt-parking').innerHTML = buildReceiptHTML(buildRecord());
    AH.pdf.printReceipt('receipt-parking');
  }

  function pdfNow() {
    if (!validate()) return;
    var record = buildRecord();
    AH.pdf.exportReceiptPDF(buildReceiptHTML(record), 'parking-' + record.tanggal + '.pdf');
  }

  function init() {
    cache();
    els.tanggal.value = u.formatDateIndoFull(u.todayISO());
    AH.cashiers.populateSelect(els.cashier);
    u.attachCurrencyMask(els.total);
    els.btnSimpan.addEventListener('click', save);
    els.btnPrint.addEventListener('click', printNow);
    els.btnPdf.addEventListener('click', pdfNow);

    renderTrackRecord();
    window.addEventListener('db:change', function (e) {
      if (e.detail && e.detail.store === 'parking') renderTrackRecord();
    });
  }

  return { init: init };
})();
