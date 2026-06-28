/* ==========================================================================
   utils.js — Shared helpers (currency, date, toast, validation)
   Namespace: AH.utils
   ========================================================================== */
window.AH = window.AH || {};

AH.utils = (function () {

  /* ---------------- Currency ---------------- */

  /** Format an integer (or numeric string) into "Rp 12.345" */
  function formatRupiah(value) {
    var n = parseInt(value, 10);
    if (isNaN(n) || n < 0) n = 0;
    return 'Rp ' + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** Strip everything except digits from a formatted/raw string and return integer */
  function parseRupiah(str) {
    if (typeof str === 'number') return Math.max(0, Math.round(str));
    if (!str) return 0;
    var digits = String(str).replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  /**
   * Attach a "live rupiah mask" to a text input: as the user types,
   * value is reformatted to "Rp 1.000" while keeping caret at the end
   * (simplest reliable approach for numeric-only POS-style fields).
   */
  function attachCurrencyMask(input, onChange) {
    input.setAttribute('inputmode', 'numeric');
    input.addEventListener('input', function () {
      var raw = parseRupiah(input.value);
      input.value = raw === 0 ? '' : formatRupiah(raw);
      if (typeof onChange === 'function') onChange(raw);
    });
    input.addEventListener('focus', function () {
      // move caret to end for predictable typing
      var v = input.value;
      input.value = '';
      input.value = v;
    });
  }

  /* ---------------- Date ---------------- */

  var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  /** "YYYY-MM-DD" for today, in local time */
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  /** "YYYY-MM" for the current month */
  function currentMonthKey() {
    return todayISO().slice(0, 7);
  }

  /** "YYYY-MM-DD" -> "Kamis, 25 Juni 2026" */
  function formatDateIndoFull(isoDate) {
    var parts = isoDate.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return HARI_ID[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  /** "YYYY-MM-DD" -> "25 Jun" (short, for chart labels) */
  function formatDateShort(isoDate) {
    var parts = isoDate.split('-').map(Number);
    return parts[2] + ' ' + BULAN_ID[parts[1] - 1].slice(0, 3);
  }

  /** "YYYY-MM-DD" -> "Kam, 25 Jun 2026" (short day + short date, for track-record lists) */
  function formatDateShortWithDay(isoDate) {
    var parts = isoDate.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return HARI_ID[d.getDay()].slice(0, 3) + ', ' + parts[2] + ' ' + BULAN_ID[parts[1] - 1].slice(0, 3) + ' ' + parts[0];
  }

  /** Current local time as "HH.mm" (e.g. "23.05") */
  function nowTimeHHMM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }

  /** "YYYY-MM" -> "Juni 2026" */
  function formatMonthLabel(monthKey) {
    var parts = monthKey.split('-').map(Number);
    return BULAN_ID[parts[1] - 1] + ' ' + parts[0];
  }

  /** "YYYY-MM" -> "Jun 2026" (compact, for the chart month navigator) */
  function formatMonthLabelShort(monthKey) {
    var parts = monthKey.split('-').map(Number);
    return BULAN_ID[parts[1] - 1].slice(0, 3) + ' ' + parts[0];
  }

  /** "YYYY-MM" shifted by `delta` months (negative = backward), e.g. shiftMonthKey('2026-06', 1) -> '2026-07' */
  function shiftMonthKey(monthKey, delta) {
    var parts = monthKey.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1 + delta, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  /** number of days in a given "YYYY-MM" */
  function daysInMonth(monthKey) {
    var parts = monthKey.split('-').map(Number);
    return new Date(parts[0], parts[1], 0).getDate();
  }

  /** list of ISO date strings for every day in month up to today (if current month) or full month */
  function datesInMonth(monthKey) {
    var total = daysInMonth(monthKey);
    var out = [];
    for (var i = 1; i <= total; i++) {
      out.push(monthKey + '-' + String(i).padStart(2, '0'));
    }
    return out;
  }

  /** list of last N ISO dates ending today, inclusive */
  function lastNDates(n) {
    var out = [];
    var d = new Date();
    for (var i = n - 1; i >= 0; i--) {
      var dt = new Date(d);
      dt.setDate(d.getDate() - i);
      var m = String(dt.getMonth() + 1).padStart(2, '0');
      var day = String(dt.getDate()).padStart(2, '0');
      out.push(dt.getFullYear() + '-' + m + '-' + day);
    }
    return out;
  }

  /* ---------------- Toast ---------------- */

  function showToast(message, type) {
    type = type || 'info';
    var container = document.getElementById('toast-container');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      el.classList.add('toast-leaving');
      setTimeout(function () { el.remove(); }, 260);
    }, 2800);
  }

  /* ---------------- Validation ---------------- */

  function isEmpty(value) {
    return value === null || value === undefined || String(value).trim() === '';
  }

  function isNegative(value) {
    return parseFloat(value) < 0;
  }

  /* ---------------- Misc ---------------- */

  /**
   * Reduce a list of records to the single latest record per date (highest
   * `id`, i.e. most recently saved) instead of summing same-day records.
   * Used for Omset Harian: a later shift's input already includes the
   * money carried over from the earlier shift, so it replaces rather than
   * adds to the earlier shift's figure for that day.
   * Returns a map: { 'YYYY-MM-DD': record }
   */
  function latestPerDate(records) {
    var byDate = {};
    records.slice().sort(function (a, b) { return a.id - b.id; }).forEach(function (r) {
      byDate[r.tanggal] = r; // later (higher id) overwrites earlier for the same date
    });
    return byDate;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  /** Shared "access denied" card for pages restricted to Admin/Supervisor (e.g. Kelola Akun, Kelola Cashier). */
  function accessDeniedHTML(message) {
    return (
      '<div class="card access-denied-card">' +
        '<div class="access-denied-icon">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>' +
        '</div>' +
        '<h3>Akses Dibatasi</h3>' +
        '<p>' + escapeHtml(message || 'Halaman ini hanya bisa diakses oleh Admin atau Supervisor.') + '</p>' +
      '</div>'
    );
  }

  return {
    formatRupiah: formatRupiah,
    parseRupiah: parseRupiah,
    attachCurrencyMask: attachCurrencyMask,
    todayISO: todayISO,
    currentMonthKey: currentMonthKey,
    shiftMonthKey: shiftMonthKey,
    formatDateIndoFull: formatDateIndoFull,
    formatDateShort: formatDateShort,
    formatDateShortWithDay: formatDateShortWithDay,
    nowTimeHHMM: nowTimeHHMM,
    formatMonthLabel: formatMonthLabel,
    formatMonthLabelShort: formatMonthLabelShort,
    daysInMonth: daysInMonth,
    datesInMonth: datesInMonth,
    lastNDates: lastNDates,
    showToast: showToast,
    isEmpty: isEmpty,
    isNegative: isNegative,
    uid: uid,
    latestPerDate: latestPerDate,
    escapeHtml: escapeHtml,
    accessDeniedHTML: accessDeniedHTML
  };
})();
