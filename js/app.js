/* ==========================================================================
   app.js — Bootstrapping, login flow, navigation/router, midnight refresh
   Namespace: AH.app
   ========================================================================== */
window.AH = window.AH || {};

AH.app = (function () {
  var u = AH.utils;

  var PAGE_TITLES = {
    dashboard: 'Dashboard',
    omset: 'Omset Harian',
    parking: 'Parking Report',
    tips: 'Tips Karyawan',
    rekap: 'Rekap Bulanan',
    akun: 'Kelola Akun',
    'cashier-manage': 'Kelola Cashier'
  };

  var modulesInitialized = false;
  var lastKnownDate = u.todayISO();

  /* ---------------- Login ---------------- */

  function showLogin() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app-shell').classList.add('hidden');
  }

  /**
   * Reveal the app shell. When `withTransition` is true (fresh login),
   * play the full choreography: sidebar slides in from the left, then the
   * dashboard cards drop in left-to-right, then the chart rises from below.
   * On a plain page-refresh with an existing session, the shell just appears.
   */
  function showApp(withTransition) {
    var sidebar = document.getElementById('sidebar');
    var cardsWrap = document.querySelector('#page-dashboard .dashboard-cards');
    var chartCard = document.querySelector('#page-dashboard .chart-card');

    if (withTransition && sidebar && cardsWrap && chartCard) {
      sidebar.classList.add('choreo-sidebar-pre');
      cardsWrap.classList.add('choreo-cards-pre');
      chartCard.classList.add('choreo-chart-pre');
    }

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    renderUserInfo();

    if (!modulesInitialized) {
      AH.dashboard.init();
      AH.omset.init();
      AH.parking.init();
      AH.tips.init();
      AH.rekap.init();
      AH.akun.init();
      AH.cashiers.initPage();
      modulesInitialized = true;
    } else {
      AH.dashboard.refresh();
      AH.rekap.refresh();
      AH.akun.refresh();
      AH.cashiers.refreshPage();
    }
    navigateTo('dashboard');

    if (withTransition && sidebar && cardsWrap && chartCard) {
      runEntranceChoreography(sidebar, cardsWrap, chartCard);
    }
  }

  function runEntranceChoreography(sidebar, cardsWrap, chartCard) {
    // force a reflow so the "pre" (hidden) state is committed before we flip to "in"
    void sidebar.offsetHeight;

    requestAnimationFrame(function () {
      sidebar.classList.remove('choreo-sidebar-pre');
      sidebar.classList.add('choreo-sidebar-in');
    });

    var T_CARDS = 320;   // sidebar is still finishing when cards start falling
    var T_CHART = 970;   // chart rises just as the last card settles
    var T_CLEANUP = 1650; // strip the one-shot classes once everything is at rest

    setTimeout(function () {
      cardsWrap.classList.remove('choreo-cards-pre');
      cardsWrap.classList.add('choreo-cards-in');
    }, T_CARDS);

    setTimeout(function () {
      chartCard.classList.remove('choreo-chart-pre');
      chartCard.classList.add('choreo-chart-in');
    }, T_CHART);

    // Cleanup: remove the choreography classes once motion has settled, so the
    // normal `.card:hover` lift effect isn't permanently overridden afterward.
    setTimeout(function () {
      sidebar.classList.remove('choreo-sidebar-in');
      cardsWrap.classList.remove('choreo-cards-in');
      chartCard.classList.remove('choreo-chart-in');
    }, T_CLEANUP);
  }

  function renderUserInfo() {
    var session = AH.auth.getSession();
    if (!session) return;
    document.getElementById('user-name').textContent = session.displayName;
    var roleLabels = { admin: 'Admin', supervisor: 'Supervisor', cashier: 'Cashier' };
    document.getElementById('user-role').textContent = roleLabels[session.role] || session.role;
    document.getElementById('user-avatar').textContent = session.displayName.charAt(0).toUpperCase();
  }

  function playLoginExit(onDone) {
    var loginScreen = document.getElementById('login-screen');
    var loginCard = document.querySelector('.login-card');

    loginScreen.classList.add('is-exiting');
    if (loginCard) loginCard.classList.add('exit');

    setTimeout(function () {
      loginScreen.classList.add('hidden');
      loginScreen.classList.remove('is-exiting');
      if (loginCard) loginCard.classList.remove('exit');
      onDone();
    }, 420);
  }

  function initLoginForm() {
    var form = document.getElementById('login-form');
    var errorBox = document.getElementById('login-error');

    var toggleBtn = document.getElementById('login-password-toggle');
    var passwordInput = document.getElementById('login-password');
    if (toggleBtn && passwordInput) {
      toggleBtn.addEventListener('click', function () {
        var showing = passwordInput.type === 'text';
        passwordInput.type = showing ? 'password' : 'text';
        toggleBtn.querySelector('.icon-eye').classList.toggle('hidden', !showing);
        toggleBtn.querySelector('.icon-eye-off').classList.toggle('hidden', showing);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var username = document.getElementById('login-username').value;
      var password = document.getElementById('login-password').value;

      if (u.isEmpty(username) || u.isEmpty(password)) {
        errorBox.textContent = 'Username dan password wajib diisi.';
        errorBox.classList.remove('hidden');
        return;
      }

      var session = AH.auth.login(username, password);
      if (!session) {
        errorBox.textContent = 'Username atau password salah.';
        errorBox.classList.remove('hidden');
        return;
      }

      errorBox.classList.add('hidden');
      playLoginExit(function () {
        form.reset();
        showApp(true);
      });
    });
  }

  function initLogout() {
    document.getElementById('btn-logout').addEventListener('click', function () {
      AH.auth.logout();
      showLogin();
    });
  }

  /* ---------------- Navigation ---------------- */

  function navigateTo(pageKey) {
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-page') === pageKey);
    });
    document.querySelectorAll('.page').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'page-' + pageKey);
    });
    document.getElementById('page-title').textContent = PAGE_TITLES[pageKey] || '';

    if (pageKey === 'dashboard') AH.dashboard.refresh();
    if (pageKey === 'rekap') AH.rekap.refresh();
    if (pageKey === 'akun') AH.akun.refresh();
    if (pageKey === 'cashier-manage') AH.cashiers.refreshPage();
  }

  function initNav() {
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigateTo(btn.getAttribute('data-page'));
      });
    });
  }

  /* ---------------- Topbar clock + midnight reset ---------------- */

  function updateTopbarDate() {
    var el = document.getElementById('topbar-date');
    if (el) el.textContent = u.formatDateIndoFull(u.todayISO());
  }

  function checkMidnightRollover() {
    var today = u.todayISO();
    if (today !== lastKnownDate) {
      lastKnownDate = today;
      updateTopbarDate();
      // refresh "today" readonly fields on input pages
      ['omset-tanggal', 'parking-tanggal', 'tips-tanggal'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = u.formatDateIndoFull(today);
      });
      AH.dashboard.refresh();
      AH.rekap.refresh();
      u.showToast('Hari baru dimulai — data harian telah diperbarui.', 'info');
    }
  }

  /* ---------------- Modal overlay close-on-backdrop ---------------- */

  function initModalBackdrop() {
    var overlay = document.getElementById('modal-overlay');
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.classList.add('hidden');
    });
  }

  /* ---------------- Boot ---------------- */

  function boot() {
    updateTopbarDate();
    initLoginForm();
    initLogout();
    initNav();
    initModalBackdrop();

    AH.db.openDB().catch(function () {
      u.showToast('Database gagal dibuka. Periksa browser Anda.', 'error');
    });

    // Security requirement: every reload/restart must start at the login
    // screen — no session carries over across page loads, even though the
    // session is still kept in localStorage during a single active visit.
    AH.auth.logout();
    showLogin();

    setInterval(checkMidnightRollover, 20000);

    window.addEventListener('error', function (e) {
      console.error('Unhandled error:', e.error || e.message);
    });
    window.addEventListener('unhandledrejection', function (e) {
      console.error('Unhandled promise rejection:', e.reason);
    });
  }

  document.addEventListener('DOMContentLoaded', boot);

  return { navigateTo: navigateTo, refreshUserInfo: renderUserInfo };
})();
