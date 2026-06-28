/* ==========================================================================
   rekap.js — Halaman Rekap Bulanan
   Namespace: AH.rekap
   ========================================================================== */
window.AH = window.AH || {};

AH.rekap = (function () {
  var u = AH.utils;
  var db = AH.db;

  var STORE_LABEL = { omset: 'Omset', parking: 'Parking', tips: 'Tips' };
  var STORE_FIELD = { omset: 'totalCashQris', parking: 'totalParking', tips: 'totalTips' };
  var STORE_BADGE = { omset: 'badge-omset', parking: 'badge-parking', tips: 'badge-tips' };
  var CHART_TITLES = { omset: 'Grafik Omset Harian', parking: 'Grafik Parking Harian', tips: 'Grafik Tips Harian' };

  // Which month is currently being viewed — defaults to the real current
  // month, but Admin/Supervisor/Cashier can browse back (capped at June 2026,
  // when the app went live) and forward again via the prev/next arrows that
  // appear on every chart card. All 3 cards stay in sync to the same month,
  // since "Rekap Bulanan" is meant to compare all three metrics side by side.
  var MIN_MONTH = '2026-06';
  var currentViewMonth = u.currentMonthKey();

  // True while the view should auto-follow the real current month (so when
  // the calendar rolls into a new month, the page advances automatically).
  // Goes false the moment the user manually browses to a specific past
  // month, and becomes true again once they navigate back to "this month".
  var isViewingLiveMonth = true;

  function sumField(records, field) {
    return records.reduce(function (acc, r) { return acc + (Number(r[field]) || 0); }, 0);
  }

  /** Omset Harian: a day's figure is its latest shift's entry (overwrite), not the sum of every shift. */
  function sumOmsetByLatestPerDay(records) {
    var byDate = u.latestPerDate(records);
    return Object.keys(byDate).reduce(function (acc, d) {
      return acc + (Number(byDate[d].totalCashQris) || 0);
    }, 0);
  }

  function fetchMonth() {
    var monthKey = currentViewMonth;
    return Promise.all([
      db.getRecordsByMonth('omset', monthKey),
      db.getRecordsByMonth('parking', monthKey),
      db.getRecordsByMonth('tips', monthKey)
    ]).then(function (r) {
      return { monthKey: monthKey, omset: r[0], parking: r[1], tips: r[2] };
    });
  }

  function renderSummary(data) {
    document.getElementById('rekap-period').textContent = u.formatMonthLabel(data.monthKey);
    document.getElementById('rekap-omset-total').textContent = u.formatRupiah(sumOmsetByLatestPerDay(data.omset));
    document.getElementById('rekap-parking-total').textContent = u.formatRupiah(sumField(data.parking, 'totalParking'));
    document.getElementById('rekap-tips-total').textContent = u.formatRupiah(sumField(data.tips, 'totalTips'));
  }

  function dailySeries(records, field, monthKey, mode) {
    var dates = u.datesInMonth(monthKey);
    var byDate = {};

    if (mode === 'overwrite') {
      var latest = u.latestPerDate(records);
      dates.forEach(function (d) {
        byDate[d] = latest[d] ? (Number(latest[d][field]) || 0) : 0;
      });
    } else {
      records.forEach(function (r) {
        byDate[r.tanggal] = (byDate[r.tanggal] || 0) + (Number(r[field]) || 0);
      });
    }

    return {
      labels: dates.map(function (d) { return d.slice(8, 10); }),
      values: dates.map(function (d) { return byDate[d] || 0; })
    };
  }

  function renderCharts(data) {
    var omsetSeries = dailySeries(data.omset, 'totalCashQris', data.monthKey, 'overwrite');
    var parkingSeries = dailySeries(data.parking, 'totalParking', data.monthKey);
    var tipsSeries = dailySeries(data.tips, 'totalTips', data.monthKey);

    AH.charts.renderLineChart('rekap-chart-omset', omsetSeries.labels, [
      { label: 'Omset', data: omsetSeries.values, colorKey: 'omset' }
    ]);
    AH.charts.renderLineChart('rekap-chart-parking', parkingSeries.labels, [
      { label: 'Parking', data: parkingSeries.values, colorKey: 'parking' }
    ]);
    AH.charts.renderLineChart('rekap-chart-tips', tipsSeries.labels, [
      { label: 'Tips', data: tipsSeries.values, colorKey: 'tips' }
    ]);
  }

  /* ---------------- Month navigator (prev/next, one synced set per chart card) ---------------- */

  function renderMonthNav() {
    var atMin = currentViewMonth <= MIN_MONTH;
    var atMax = currentViewMonth >= u.currentMonthKey();
    var label = u.formatMonthLabelShort(currentViewMonth);

    document.querySelectorAll('.chart-month-prev').forEach(function (b) { b.disabled = atMin; });
    document.querySelectorAll('.chart-month-next').forEach(function (b) { b.disabled = atMax; });
    document.querySelectorAll('.chart-month-label').forEach(function (el) { el.textContent = label; });
  }

  function goToMonth(monthKey) {
    if (monthKey < MIN_MONTH) monthKey = MIN_MONTH;
    var maxMonth = u.currentMonthKey();
    if (monthKey > maxMonth) monthKey = maxMonth;
    currentViewMonth = monthKey;
    isViewingLiveMonth = (monthKey === maxMonth);
    refresh();
  }

  /* ---------------- Track Record Edit (audit log) ---------------- */

  function renderTrackLog() {
    var wrap = document.getElementById('rekap-tracklog-wrap');
    if (!wrap) return;

    db.getRecordsByMonth('editLog', currentViewMonth).then(function (logs) {
      logs.sort(function (a, b) {
        return (b.createdAt || '').localeCompare(a.createdAt || '') || b.id - a.id;
      });

      if (logs.length === 0) {
        wrap.innerHTML = '<div class="table-empty">Belum ada riwayat edit bulan ini.</div>';
        return;
      }

      var body = logs.map(function (l) {
        return (
          '<tr>' +
            '<td>' + u.formatDateIndoFull(l.tanggal) + '</td>' +
            '<td><span class="badge ' + STORE_BADGE[l.jenisData] + '">' + STORE_LABEL[l.jenisData] + '</span></td>' +
            '<td class="cell-money">' + u.formatRupiah(l.nominalAwal) + '</td>' +
            '<td class="cell-money">' + u.formatRupiah(l.nominalAkhir) + '</td>' +
            '<td>' + u.escapeHtml(l.catatan) + '</td>' +
          '</tr>'
        );
      }).join('');

      wrap.innerHTML =
        '<table class="data-table"><thead><tr>' +
          '<th>Tanggal</th><th>Jenis Data</th><th>Nominal Awal</th><th>Nominal Akhir</th><th>Catatan</th>' +
        '</tr></thead><tbody>' + body + '</tbody></table>';
    });
  }

  /** Show/hide manager-only UI (chart edit buttons + track record card). Re-run on every login/navigation, not just once. */
  function applyRoleGating() {
    var canManage = AH.auth.canManageRekap();
    ['omset', 'parking', 'tips'].forEach(function (store) {
      var btn = document.getElementById('rekap-edit-' + store);
      if (btn) btn.classList.toggle('hidden', !canManage);
    });
    var trackCard = document.getElementById('rekap-tracklog-card');
    if (trackCard) trackCard.classList.toggle('hidden', !canManage);
  }

  function refresh() {
    if (isViewingLiveMonth) currentViewMonth = u.currentMonthKey();
    applyRoleGating();
    renderMonthNav();
    fetchMonth().then(function (data) {
      renderSummary(data);
      renderCharts(data);
    });
    if (AH.auth.canManageRekap()) renderTrackLog();
  }

  /* ---------------- Modal ---------------- */

  function showModal(innerHTML) {
    var overlay = document.getElementById('modal-overlay');
    overlay.innerHTML = '<div class="modal-box">' + innerHTML + '</div>';
    overlay.classList.remove('hidden');
  }
  function hideModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  /** Edit a single record's date/nominal, requiring a note explaining why — logged to Track Record. */
  function openEditModal(store, id) {
    db.getRecord(store, id).then(function (rec) {
      if (!rec) return;
      var field = STORE_FIELD[store];

      showModal(
        '<h3>Edit Data ' + STORE_LABEL[store] + '</h3>' +
        '<p>Ubah tanggal atau nominal, lalu jelaskan alasan perubahan ini.</p>' +
        '<div class="field-group"><label>Tanggal</label><input type="date" id="modal-edit-tanggal" value="' + rec.tanggal + '"></div>' +
        '<div class="field-group"><label>Nominal</label><input type="text" id="modal-edit-nominal" class="money-input" value="' + u.formatRupiah(rec[field]) + '"></div>' +
        '<div class="field-group"><label>Catatan (alasan edit)</label><textarea id="modal-edit-catatan" rows="3" placeholder="Contoh: koreksi salah input nominal QRIS"></textarea><span class="field-hint hidden" id="modal-catatan-hint">Catatan wajib diisi.</span></div>' +
        '<div class="modal-actions">' +
          '<button class="btn btn-secondary" id="modal-cancel">Batal</button>' +
          '<button class="btn btn-primary" id="modal-save">Simpan Perubahan</button>' +
        '</div>'
      );

      var nominalInput = document.getElementById('modal-edit-nominal');
      u.attachCurrencyMask(nominalInput);

      document.getElementById('modal-cancel').addEventListener('click', hideModal);
      document.getElementById('modal-save').addEventListener('click', function () {
        var newTanggal = document.getElementById('modal-edit-tanggal').value || rec.tanggal;
        var newNominal = u.parseRupiah(nominalInput.value);
        var catatanEl = document.getElementById('modal-edit-catatan');
        var catatan = catatanEl.value.trim();
        var hint = document.getElementById('modal-catatan-hint');

        if (newNominal < 0) {
          u.showToast('Nominal tidak boleh negatif.', 'error');
          return;
        }
        if (!catatan) {
          catatanEl.classList.add('input-error');
          hint.classList.remove('hidden');
          u.showToast('Catatan alasan edit wajib diisi.', 'error');
          return;
        }

        var nominalAwal = Number(rec[field]) || 0;
        var updated = Object.assign({}, rec);
        updated.tanggal = newTanggal;
        updated[field] = newNominal;

        db.updateRecord(store, id, updated).then(function () {
          return db.addRecord('editLog', {
            tanggal: newTanggal,
            jenisData: store,
            nominalAwal: nominalAwal,
            nominalAkhir: newNominal,
            catatan: catatan,
            editedBy: (AH.auth.getSession() || {}).displayName || '-'
          });
        }).then(function () {
          u.showToast('Data berhasil diperbarui', 'success');
          hideModal();
          refresh();
        });
      });
    });
  }

  /**
   * Opened from the pencil icon on a chart card (Omset/Parking/Tips Harian).
   * Lets Admin/Supervisor pick which date's record to edit, scoped to the
   * month currently being viewed, then hands off to the edit modal above.
   */
  function openChartEditPicker(store) {
    db.getRecordsByMonth(store, currentViewMonth).then(function (records) {
      if (records.length === 0) {
        u.showToast('Belum ada data ' + STORE_LABEL[store] + ' bulan ini.', 'info');
        return;
      }
      records.sort(function (a, b) { return b.tanggal.localeCompare(a.tanggal) || b.id - a.id; });

      var field = STORE_FIELD[store];
      var options = records.map(function (r) {
        var label = u.formatDateIndoFull(r.tanggal) + ' — ' + r.cashier + ' — ' + u.formatRupiah(r[field]);
        return '<option value="' + r.id + '">' + u.escapeHtml(label) + '</option>';
      }).join('');

      showModal(
        '<h3>Edit ' + STORE_LABEL[store] + ' Harian</h3>' +
        '<p>Pilih tanggal / data yang nominalnya ingin diubah.</p>' +
        '<div class="field-group"><label>Tanggal &amp; Data</label><select id="modal-pick-record">' + options + '</select></div>' +
        '<div class="modal-actions">' +
          '<button class="btn btn-secondary" id="modal-cancel">Batal</button>' +
          '<button class="btn btn-primary" id="modal-next">Lanjut Edit</button>' +
        '</div>'
      );

      document.getElementById('modal-cancel').addEventListener('click', hideModal);
      document.getElementById('modal-next').addEventListener('click', function () {
        var id = Number(document.getElementById('modal-pick-record').value);
        openEditModal(store, id);
      });
    });
  }

  /**
   * PDF export for a chart card. Omset gets just the chart image (it already
   * has its own detailed receipt PDF on the Omset page). Parking & Tips also
   * get a full Track Record table of that month's transactions appended.
   */
  function exportChartAsPdf(store) {
    var periodLabel = u.formatMonthLabel(currentViewMonth);
    var filename = 'rekap-' + store + '-' + currentViewMonth + '.pdf';

    if (store === 'omset') {
      AH.pdf.exportChartPDF('rekap-chart-omset', CHART_TITLES.omset, periodLabel, filename);
      return;
    }

    var field = STORE_FIELD[store];
    db.getRecordsByMonth(store, currentViewMonth).then(function (records) {
      records.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal) || (a.jam || '').localeCompare(b.jam || ''); });
      var transactions = records.map(function (r) {
        return {
          tanggalLabel: u.formatDateIndoFull(r.tanggal),
          jam: r.jam || '-',
          cashier: r.cashier,
          nominalLabel: u.formatRupiah(r[field])
        };
      });
      AH.pdf.exportChartPDF('rekap-chart-' + store, CHART_TITLES[store], periodLabel, filename, transactions);
    });
  }

  function init() {
    var chartEditButtons = {
      omset: document.getElementById('rekap-edit-omset'),
      parking: document.getElementById('rekap-edit-parking'),
      tips: document.getElementById('rekap-edit-tips')
    };
    var chartPdfButtons = {
      omset: document.getElementById('rekap-pdf-omset'),
      parking: document.getElementById('rekap-pdf-parking'),
      tips: document.getElementById('rekap-pdf-tips')
    };

    // Click handlers are attached once; visibility itself is re-evaluated on
    // every refresh() so re-logging in as a different role updates correctly
    // without needing a page reload.
    Object.keys(chartEditButtons).forEach(function (store) {
      if (chartEditButtons[store]) {
        chartEditButtons[store].addEventListener('click', function () { openChartEditPicker(store); });
      }
    });

    // PDF export is a read-only report — available to every role, no gating needed.
    Object.keys(chartPdfButtons).forEach(function (store) {
      if (chartPdfButtons[store]) {
        chartPdfButtons[store].addEventListener('click', function () { exportChartAsPdf(store); });
      }
    });

    document.querySelectorAll('.chart-month-prev').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        goToMonth(u.shiftMonthKey(currentViewMonth, -1));
      });
    });
    document.querySelectorAll('.chart-month-next').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        goToMonth(u.shiftMonthKey(currentViewMonth, 1));
      });
    });

    refresh();
  }

  window.addEventListener('db:change', function () {
    var page = document.getElementById('page-rekap');
    if (page && page.classList.contains('active')) refresh();
  });

  return { init: init, refresh: refresh };
})();
