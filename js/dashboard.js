/* ==========================================================================
   dashboard.js — Dashboard cards + trend chart
   Namespace: AH.dashboard
   ========================================================================== */
window.AH = window.AH || {};

AH.dashboard = (function () {
  var u = AH.utils;
  var db = AH.db;

  function sumField(records, field) {
    return records.reduce(function (acc, r) { return acc + (Number(r[field]) || 0); }, 0);
  }

  /** Omset Harian: the latest shift's saved entry already includes money carried over from
   *  the earlier shift, so it overwrites (not adds to) the earlier shift's figure for that day. */
  function omsetValueForDate(records, date) {
    var byDate = u.latestPerDate(records);
    return byDate[date] ? (Number(byDate[date].totalCashQris) || 0) : 0;
  }

  function renderCards() {
    var today = u.todayISO();

    Promise.all([
      db.getRecordsByDate('omset', today),
      db.getRecordsByDate('parking', today),
      db.getRecordsByDate('tips', today)
    ]).then(function (results) {
      var omsetRecords = results[0], parkingRecords = results[1], tipsRecords = results[2];

      var omsetTotal = omsetValueForDate(omsetRecords, today);
      var parkingTotal = sumField(parkingRecords, 'totalParking');
      var tipsTotal = sumField(tipsRecords, 'totalTips');

      setText('card-omset-value', u.formatRupiah(omsetTotal));
      setText('card-parking-value', u.formatRupiah(parkingTotal));
      setText('card-tips-value', u.formatRupiah(tipsTotal));
    }).catch(function () {
      u.showToast('Gagal memuat data dashboard.', 'error');
    });
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function renderChart() {
    var dates = u.lastNDates(7);

    Promise.all(dates.map(function (d) {
      return Promise.all([
        db.getRecordsByDate('omset', d),
        db.getRecordsByDate('parking', d),
        db.getRecordsByDate('tips', d)
      ]).then(function (r) {
        return {
          omset: omsetValueForDate(r[0], d),
          parking: sumField(r[1], 'totalParking'),
          tips: sumField(r[2], 'totalTips')
        };
      });
    })).then(function (perDay) {
      var labels = dates.map(u.formatDateShort);
      AH.charts.renderLineChart('dashboard-chart', labels, [
        { label: 'Omset', data: perDay.map(function (d) { return d.omset; }), colorKey: 'omset' },
        { label: 'Parking', data: perDay.map(function (d) { return d.parking; }), colorKey: 'parking' },
        { label: 'Tips', data: perDay.map(function (d) { return d.tips; }), colorKey: 'tips' }
      ]);
    });
  }

  function refresh() {
    renderCards();
    renderChart();
  }

  function init() {
    refresh();
  }

  window.addEventListener('db:change', function () {
    refresh();
  });

  return { init: init, refresh: refresh };
})();
