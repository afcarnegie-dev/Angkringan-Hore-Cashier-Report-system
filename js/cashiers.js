/* ==========================================================================
   cashiers.js — Manage the "Cashier" dropdown list (Omset/Parking/Tips)
   Persisted in localStorage so Admin can add/remove names with zero coding
   as staff resign or join. Namespace: AH.cashiers
   ========================================================================== */
window.AH = window.AH || {};

AH.cashiers = (function () {
  var KEY = 'ah_cashier_list';
  var DEFAULTS = ['Af', 'Amel', 'Cristin', 'Fera', 'Firman', 'Inziana', 'Nada'];
  var SELECT_IDS = ['omset-cashier', 'parking-cashier', 'tips-cashier'];

  function getList() {
    try {
      var raw = localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : null;
      return (Array.isArray(list) && list.length > 0) ? list : DEFAULTS.slice();
    } catch (e) {
      return DEFAULTS.slice();
    }
  }

  function saveList(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
    refreshAllSelects();
  }

  function addName(name) {
    name = String(name || '').trim();
    if (!name) return { ok: false, error: 'Nama tidak boleh kosong.' };
    if (name.length > 30) return { ok: false, error: 'Nama terlalu panjang.' };

    var list = getList();
    var exists = list.some(function (n) { return n.toLowerCase() === name.toLowerCase(); });
    if (exists) return { ok: false, error: 'Nama itu sudah ada di daftar.' };

    list.push(name);
    saveList(list);
    return { ok: true };
  }

  function removeName(name) {
    var list = getList().filter(function (n) { return n !== name; });
    saveList(list);
  }

  function resetToDefault() {
    saveList(DEFAULTS.slice());
  }

  /** Rebuild a single <select>'s options from the current list, keeping the current selection if it still exists. */
  function populateSelect(selectEl) {
    if (!selectEl) return;
    var currentValue = selectEl.value;
    var list = getList();
    var html = '<option value="">Pilih Cashier</option>' +
      list.map(function (name) {
        var safe = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        return '<option>' + safe + '</option>';
      }).join('');
    selectEl.innerHTML = html;
    if (list.indexOf(currentValue) !== -1) selectEl.value = currentValue;
  }

  /** Re-populate every Cashier <select> on the page (Omset/Parking/Tips) — called after any list change. */
  function refreshAllSelects() {
    SELECT_IDS.forEach(function (id) { populateSelect(document.getElementById(id)); });
  }

  /* ---------------- Kelola Cashier page (Admin & Supervisor only) ---------------- */

  function renderPage() {
    var wrap = document.getElementById('cashier-manage-wrap');
    if (!wrap) return;

    if (!AH.auth.canManageRekap()) {
      wrap.innerHTML = AH.utils.accessDeniedHTML('Halaman Kelola Cashier hanya bisa diakses oleh Admin atau Supervisor.');
      return;
    }

    var list = getList();
    var chips = list.length === 0
      ? '<span class="cashier-chip-empty">Belum ada nama cashier.</span>'
      : list.map(function (name) {
          var safe = AH.utils.escapeHtml(name);
          return '<span class="cashier-chip">' + safe + '<button type="button" class="cashier-chip-remove" data-name="' + safe + '" title="Hapus">&times;</button></span>';
        }).join('');

    wrap.innerHTML =
      '<div class="card cashier-manage-card">' +
        '<div class="page-section-title">Daftar Nama Cashier</div>' +
        '<p class="akun-intro">Nama-nama ini muncul di dropdown Cashier pada tab Omset Harian, Parking Report, dan Tips Karyawan. Tambah saat ada karyawan baru, hapus saat ada yang resign.</p>' +
        '<div class="cashier-chip-list" id="cashier-chip-list">' + chips + '</div>' +
        '<div class="cashier-add-row">' +
          '<input type="text" id="cashier-add-input" placeholder="Nama cashier baru...">' +
          '<button class="btn btn-primary btn-sm" id="cashier-add-btn">+ Tambah</button>' +
        '</div>' +
        '<button class="btn btn-outline btn-sm" id="cashier-reset-btn" style="margin-top:14px;">Kembalikan ke Daftar Default</button>' +
      '</div>';
  }

  function initPage() {
    var wrap = document.getElementById('cashier-manage-wrap');
    if (!wrap) return;

    wrap.addEventListener('click', function (e) {
      if (e.target.id === 'cashier-add-btn') {
        var input = document.getElementById('cashier-add-input');
        var result = addName(input.value);
        if (!result.ok) {
          AH.utils.showToast(result.error, 'error');
          return;
        }
        input.value = '';
        AH.utils.showToast('Nama cashier ditambahkan', 'success');
        renderPage();
        return;
      }
      if (e.target.classList.contains('cashier-chip-remove')) {
        var name = e.target.getAttribute('data-name');
        removeName(name);
        AH.utils.showToast('"' + name + '" dihapus dari daftar', 'success');
        renderPage();
        return;
      }
      if (e.target.id === 'cashier-reset-btn') {
        resetToDefault();
        AH.utils.showToast('Daftar cashier dikembalikan ke default', 'success');
        renderPage();
        return;
      }
    });

    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'cashier-add-input') {
        e.preventDefault();
        document.getElementById('cashier-add-btn').click();
      }
    });

    renderPage();
  }

  return {
    getList: getList,
    addName: addName,
    removeName: removeName,
    resetToDefault: resetToDefault,
    populateSelect: populateSelect,
    refreshAllSelects: refreshAllSelects,
    initPage: initPage,
    refreshPage: renderPage
  };
})();
