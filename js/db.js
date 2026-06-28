/* ==========================================================================
   db.js — IndexedDB layer
   Namespace: AH.db
   Stores: omset, parking, tips, editLog
   Every store has: id (autoIncrement), tanggal ("YYYY-MM-DD"), bulan ("YYYY-MM")
   ========================================================================== */
window.AH = window.AH || {};

AH.db = (function () {
  var DB_NAME = 'angkringanHoreDB';
  var DB_VERSION = 2;
  var STORES = ['omset', 'parking', 'tips', 'editLog'];

  var _dbPromise = null;

  function openDB() {
    if (_dbPromise) return _dbPromise;

    _dbPromise = new Promise(function (resolve, reject) {
      var request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = function (e) {
        var db = e.target.result;
        STORES.forEach(function (storeName) {
          if (!db.objectStoreNames.contains(storeName)) {
            var store = db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
            store.createIndex('tanggal', 'tanggal', { unique: false });
            store.createIndex('bulan', 'bulan', { unique: false });
          }
        });
      };

      request.onsuccess = function (e) { resolve(e.target.result); };

      request.onerror = function () {
        AH.utils.showToast('Database gagal dibuka. Coba muat ulang aplikasi.', 'error');
        reject(request.error);
      };
    });

    return _dbPromise;
  }

  function withStore(storeName, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, mode);
        var store = tx.objectStore(storeName);
        var result;
        try {
          result = fn(store);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }

  function emitChange(storeName, action, record) {
    window.dispatchEvent(new CustomEvent('db:change', {
      detail: { store: storeName, action: action, record: record }
    }));
  }

  /** Add a record. `data` must include `tanggal` ("YYYY-MM-DD"); `bulan` is derived automatically. */
  function addRecord(storeName, data) {
    var payload = Object.assign({}, data);
    payload.bulan = (payload.tanggal || '').slice(0, 7);
    payload.createdAt = new Date().toISOString();

    var newId;
    return withStore(storeName, 'readwrite', function (store) {
      var req = store.add(payload);
      req.onsuccess = function () { newId = req.result; };
    }).then(function () {
      payload.id = newId;
      emitChange(storeName, 'add', payload);
      return payload;
    }).catch(function (err) {
      AH.utils.showToast('Data gagal disimpan. Silakan coba lagi.', 'error');
      throw err;
    });
  }

  function updateRecord(storeName, id, data) {
    var payload = Object.assign({}, data, { id: id });
    payload.bulan = (payload.tanggal || '').slice(0, 7);
    payload.updatedAt = new Date().toISOString();

    return withStore(storeName, 'readwrite', function (store) {
      store.put(payload);
    }).then(function () {
      emitChange(storeName, 'update', payload);
      return payload;
    }).catch(function (err) {
      AH.utils.showToast('Perubahan gagal disimpan.', 'error');
      throw err;
    });
  }

  function deleteRecord(storeName, id) {
    return withStore(storeName, 'readwrite', function (store) {
      store.delete(id);
    }).then(function () {
      emitChange(storeName, 'delete', { id: id });
    }).catch(function (err) {
      AH.utils.showToast('Data gagal dihapus.', 'error');
      throw err;
    });
  }

  function getRecord(storeName, id) {
    var result;
    return withStore(storeName, 'readonly', function (store) {
      var req = store.get(id);
      req.onsuccess = function () { result = req.result; };
    }).then(function () {
      if (!result) {
        AH.utils.showToast('Data tidak ditemukan.', 'error');
      }
      return result || null;
    });
  }

  function getAllRecords(storeName) {
    var result = [];
    return withStore(storeName, 'readonly', function (store) {
      var req = store.getAll();
      req.onsuccess = function () { result = req.result || []; };
    }).then(function () { return result; });
  }

  function getRecordsByIndex(storeName, indexName, value) {
    var result = [];
    return withStore(storeName, 'readonly', function (store) {
      var idx = store.index(indexName);
      var req = idx.getAll(value);
      req.onsuccess = function () { result = req.result || []; };
    }).then(function () { return result; });
  }

  function getRecordsByDate(storeName, isoDate) {
    return getRecordsByIndex(storeName, 'tanggal', isoDate);
  }

  function getRecordsByMonth(storeName, monthKey) {
    return getRecordsByIndex(storeName, 'bulan', monthKey);
  }

  return {
    STORES: STORES,
    openDB: openDB,
    addRecord: addRecord,
    updateRecord: updateRecord,
    deleteRecord: deleteRecord,
    getRecord: getRecord,
    getAllRecords: getAllRecords,
    getRecordsByDate: getRecordsByDate,
    getRecordsByMonth: getRecordsByMonth
  };
})();
