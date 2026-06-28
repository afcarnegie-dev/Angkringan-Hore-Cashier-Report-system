/* ==========================================================================
   akun.js — Halaman Kelola Akun (Admin & Supervisor only)
   Nav item stays visible to everyone; access is gated at the content level —
   Cashier sees an "Akses Dibatasi" card instead of the account management UI.
   Lets Admin/Supervisor rotate username/password/displayName for any of the
   3 roles with zero coding — essential when staff resign and credentials
   must change.
   Namespace: AH.akun
   ========================================================================== */
window.AH = window.AH || {};

AH.akun = (function () {
  var u = AH.utils;

  var ROLE_LABEL = { admin: 'Admin', supervisor: 'Supervisor', cashier: 'Cashier' };
  var ROLE_DESC = {
    admin: 'Akses penuh: input data, print/PDF, serta edit & hapus di Rekap Bulanan.',
    supervisor: 'Sama seperti Admin untuk Rekap Bulanan, ditambah input data harian.',
    cashier: 'Bisa input, simpan, print, dan export PDF — tidak bisa edit/hapus data lama.'
  };

  function renderCards() {
    var wrap = document.getElementById('akun-cards-wrap');
    if (!wrap) return;

    if (!AH.auth.canManageRekap()) {
      wrap.innerHTML = u.accessDeniedHTML('Halaman Kelola Akun hanya bisa diakses oleh Admin atau Supervisor.');
      return;
    }

    var users = AH.auth.getEffectiveUsers();
    wrap.innerHTML = AH.auth.ROLES.map(function (role) {
      var acc = users.find(function (x) { return x.role === role; });
      return (
        '<div class="card akun-card" data-role="' + role + '">' +
          '<div class="akun-card-head">' +
            '<span class="badge ' + roleBadgeClass(role) + '">' + ROLE_LABEL[role] + '</span>' +
          '</div>' +
          '<div class="akun-field-display"><span class="akun-field-label">Nama</span><span class="akun-field-value">' + u.escapeHtml(acc.displayName) + '</span></div>' +
          '<div class="akun-field-display"><span class="akun-field-label">Username</span><span class="akun-field-value">' + u.escapeHtml(acc.username) + '</span></div>' +
          '<div class="akun-field-display">' +
            '<span class="akun-field-label">Password</span>' +
            '<span class="akun-field-value akun-password-mask" data-pass="' + u.escapeHtml(acc.password) + '">••••••••</span>' +
            '<button type="button" class="akun-toggle-pass" title="Lihat/sembunyikan password">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>' +
            '</button>' +
          '</div>' +
          '<p class="akun-role-desc">' + ROLE_DESC[role] + '</p>' +
          '<div class="btn-row akun-card-actions">' +
            '<button class="btn btn-primary btn-sm akun-btn-edit" data-role="' + role + '">Ubah Kredensial</button>' +
            '<button class="btn btn-outline btn-sm akun-btn-reset" data-role="' + role + '">Kembalikan ke Default</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function roleBadgeClass(role) {
    if (role === 'admin') return 'badge-omset';
    if (role === 'supervisor') return 'badge-tips';
    return 'badge-parking';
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

  function openEditModal(role) {
    var acc = AH.auth.getEffectiveUser(role);

    showModal(
      '<h3>Ubah Akun ' + ROLE_LABEL[role] + '</h3>' +
      '<p>Username &amp; password baru akan langsung berlaku untuk login selanjutnya.</p>' +
      '<div class="field-group"><label>Nama</label><input type="text" id="akun-edit-name" value="' + u.escapeHtml(acc.displayName) + '"></div>' +
      '<div class="field-group"><label>Username</label><input type="text" id="akun-edit-username" value="' + u.escapeHtml(acc.username) + '"></div>' +
      '<div class="field-group"><label>Password Baru</label><input type="text" id="akun-edit-password" value="' + u.escapeHtml(acc.password) + '"></div>' +
      '<div class="field-group"><label>Ulangi Password Baru</label><input type="text" id="akun-edit-password2" value="' + u.escapeHtml(acc.password) + '"></div>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-secondary" id="modal-cancel">Batal</button>' +
        '<button class="btn btn-primary" id="modal-save">Simpan</button>' +
      '</div>'
    );

    document.getElementById('modal-cancel').addEventListener('click', hideModal);
    document.getElementById('modal-save').addEventListener('click', function () {
      var name = document.getElementById('akun-edit-name').value;
      var username = document.getElementById('akun-edit-username').value;
      var pass1 = document.getElementById('akun-edit-password').value;
      var pass2 = document.getElementById('akun-edit-password2').value;

      if (pass1 !== pass2) {
        u.showToast('Konfirmasi password tidak cocok.', 'error');
        return;
      }

      var result = AH.auth.updateUserCredentials(role, { displayName: name, username: username, password: pass1 });
      if (!result.ok) {
        u.showToast(result.error, 'error');
        return;
      }

      u.showToast('Kredensial ' + ROLE_LABEL[role] + ' berhasil diperbarui', 'success');
      hideModal();
      renderCards();
      if (window.AH.app && AH.app.refreshUserInfo) AH.app.refreshUserInfo();
    });
  }

  function openResetModal(role) {
    showModal(
      '<h3>Kembalikan ke Default?</h3>' +
      '<p>Username &amp; password akun ' + ROLE_LABEL[role] + ' akan dikembalikan ke nilai bawaan aplikasi.</p>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-secondary" id="modal-cancel">Batal</button>' +
        '<button class="btn btn-danger" id="modal-confirm-reset">Kembalikan</button>' +
      '</div>'
    );
    document.getElementById('modal-cancel').addEventListener('click', hideModal);
    document.getElementById('modal-confirm-reset').addEventListener('click', function () {
      AH.auth.resetUserToDefault(role);
      u.showToast('Akun ' + ROLE_LABEL[role] + ' dikembalikan ke default', 'success');
      hideModal();
      renderCards();
      if (window.AH.app && AH.app.refreshUserInfo) AH.app.refreshUserInfo();
    });
  }

  function init() {
    var wrap = document.getElementById('akun-cards-wrap');
    if (!wrap) return;

    wrap.addEventListener('click', function (e) {
      var maskEl = e.target.closest('.akun-toggle-pass');
      if (maskEl) {
        var valueEl = maskEl.previousElementSibling;
        var isMasked = valueEl.textContent === '••••••••';
        valueEl.textContent = isMasked ? valueEl.getAttribute('data-pass') : '••••••••';
        return;
      }
      var editBtn = e.target.closest('.akun-btn-edit');
      if (editBtn) { openEditModal(editBtn.getAttribute('data-role')); return; }
      var resetBtn = e.target.closest('.akun-btn-reset');
      if (resetBtn) { openResetModal(resetBtn.getAttribute('data-role')); return; }
    });

    renderCards();
  }

  return { init: init, refresh: renderCards };
})();
