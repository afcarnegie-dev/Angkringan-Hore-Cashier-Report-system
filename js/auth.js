/* ==========================================================================
   auth.js — Login, session (localStorage), role helpers, account management
   Namespace: AH.auth
   ========================================================================== */
window.AH = window.AH || {};

AH.auth = (function () {
  var SESSION_KEY = 'ah_session';
  var OVERRIDES_KEY = 'ah_user_overrides';

  /** Original factory-set credentials. Never mutated — used as the "Reset to Default" fallback. */
  var DEFAULT_USERS = [
    { username: 'inziana', password: 'inziana2405', role: 'admin', displayName: 'Inziana' },
    { username: 'kristin', password: 'kristin3928', role: 'cashier', displayName: 'Kristin' },
    { username: 'asyrof', password: 'asyrof3181', role: 'supervisor', displayName: 'Asyrof' }
  ];

  var ROLES = ['admin', 'supervisor', 'cashier'];

  /* ---------------- Overrides (so Admin can change credentials with zero coding) ---------------- */

  function getOverrides() {
    try {
      var raw = localStorage.getItem(OVERRIDES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveOverrides(overrides) {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  }

  /** Effective credentials right now: factory defaults with any saved overrides applied, per role. */
  function getEffectiveUsers() {
    var overrides = getOverrides();
    return DEFAULT_USERS.map(function (u) {
      var o = overrides[u.role];
      return o ? Object.assign({}, u, o) : Object.assign({}, u);
    });
  }

  function getEffectiveUser(role) {
    return getEffectiveUsers().find(function (u) { return u.role === role; }) || null;
  }

  /**
   * Update one account's username/password/displayName. Used by the
   * Admin-only "Kelola Akun" page — this is how credentials get rotated
   * when staff resign, with no code editing required.
   */
  function updateUserCredentials(role, fields) {
    var newUsername = String(fields.username || '').trim().toLowerCase();
    var newPassword = String(fields.password || '');
    var newDisplayName = String(fields.displayName || '').trim();

    if (!newUsername || !newPassword || !newDisplayName) {
      return { ok: false, error: 'Semua field wajib diisi.' };
    }
    if (newPassword.length < 4) {
      return { ok: false, error: 'Password minimal 4 karakter.' };
    }

    var clash = getEffectiveUsers().some(function (u) { return u.role !== role && u.username === newUsername; });
    if (clash) {
      return { ok: false, error: 'Username itu sudah dipakai akun lain.' };
    }

    var overrides = getOverrides();
    overrides[role] = { username: newUsername, password: newPassword, displayName: newDisplayName };
    saveOverrides(overrides);

    // If the account being edited is the one currently logged in, refresh the
    // session immediately so the topbar/name updates without forcing re-login.
    var session = getSession();
    if (session && session.role === role) {
      session.username = newUsername;
      session.displayName = newDisplayName;
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }

    return { ok: true };
  }

  /** Revert one role's credentials back to the factory default. */
  function resetUserToDefault(role) {
    var overrides = getOverrides();
    delete overrides[role];
    saveOverrides(overrides);
  }

  /* ---------------- Login / session ---------------- */

  function login(username, password) {
    var match = getEffectiveUsers().find(function (u) {
      return u.username === String(username).trim().toLowerCase() && u.password === password;
    });
    if (!match) return null;

    var session = {
      username: match.username,
      displayName: match.displayName,
      role: match.role,
      loginAt: new Date().toISOString()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function getSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function isAuthenticated() {
    return !!getSession();
  }

  function isAdmin() {
    var s = getSession();
    return !!s && s.role === 'admin';
  }

  function isSupervisor() {
    var s = getSession();
    return !!s && s.role === 'supervisor';
  }

  /** Admin & Supervisor both get Rekap Bulanan edit/delete rights; Cashier does not. */
  function canManageRekap() {
    return isAdmin() || isSupervisor();
  }

  function isCashier() {
    var s = getSession();
    return !!s && s.role === 'cashier';
  }

  /**
   * Fixed display name for a given role, sourced from the current effective
   * credentials (defaults + any overrides) — not the active session — so
   * printed receipts always show the real Admin/Supervisor name regardless
   * of who is actually operating the till.
   */
  function getFixedName(role) {
    var match = getEffectiveUser(role);
    return match ? match.displayName : '-';
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  return {
    login: login,
    getSession: getSession,
    isAuthenticated: isAuthenticated,
    isAdmin: isAdmin,
    isSupervisor: isSupervisor,
    canManageRekap: canManageRekap,
    isCashier: isCashier,
    getFixedName: getFixedName,
    logout: logout,
    ROLES: ROLES,
    getEffectiveUsers: getEffectiveUsers,
    getEffectiveUser: getEffectiveUser,
    updateUserCredentials: updateUserCredentials,
    resetUserToDefault: resetUserToDefault
  };
})();
