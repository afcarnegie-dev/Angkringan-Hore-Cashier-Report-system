/* ==========================================================================
   pdf.js — Print (thermal 58mm) + PDF export via html2pdf.js
   Namespace: AH.pdf

   IMPORTANT: exportReceiptPDF/exportChartPDF build a FRESH element and
   append it to <body> in normal document flow (no position:fixed / negative
   z-index tricks) — that off-screen-hiding approach was found to make
   html2canvas capture a blank canvas in real-world testing. Appending
   normally (briefly visible for a fraction of a second while it's captured,
   then removed) is the proven-reliable pattern, matching a working
   reference implementation. scrollY/windowHeight are passed to html2canvas
   for the same reason: without them, html2canvas can compute the wrong
   capture bounds.
   ========================================================================== */
window.AH = window.AH || {};

AH.pdf = (function () {

  /** Print a hidden receipt template element using the browser print dialog. */
  function printReceipt(templateId) {
    var el = document.getElementById(templateId);
    if (!el) return;
    el.classList.add('printing');
    window.requestAnimationFrame(function () {
      window.print();
      setTimeout(function () { el.classList.remove('printing'); }, 400);
    });
  }

  /** Export a receipt (built fresh from `html`) to a 58mm-wide PDF file. */
  function exportReceiptPDF(html, filename) {
    if (typeof html2pdf === 'undefined') {
      AH.utils.showToast('Modul PDF belum siap, coba lagi sebentar.', 'error');
      return;
    }

    var element = document.createElement('div');
    element.innerHTML = html;
    document.body.appendChild(element);

    var receiptHeightMm = Math.max(80, element.scrollHeight * 0.4 + 40);

    html2pdf().set({
      margin: 0,
      filename: filename || 'struk.pdf',
      image: { type: 'jpeg', quality: 1 },
      html2canvas: {
        scale: 3,
        scrollY: 0,
        backgroundColor: '#ffffff',
        windowHeight: element.scrollHeight
      },
      jsPDF: { unit: 'mm', format: [58, receiptHeightMm], orientation: 'portrait' }
    }).from(element).save().then(function () {
      document.body.removeChild(element);
      AH.utils.showToast('PDF berhasil diunduh', 'success');
    }).catch(function (err) {
      console.error('exportReceiptPDF failed:', err);
      if (element.parentNode) document.body.removeChild(element);
      AH.utils.showToast('Gagal membuat PDF', 'error');
    });
  }

  /**
   * Export a single Rekap Bulanan chart (Omset/Parking/Tips Harian) as a
   * standalone PDF report page. When `transactions` is given (Parking/Tips),
   * a Track Record table is appended below the chart and the page switches
   * to portrait to give the table room.
   */
  function exportChartPDF(canvasId, title, periodLabel, filename, transactions) {
    var imgData = AH.charts.toImage(canvasId);
    if (!imgData) {
      AH.utils.showToast('Grafik belum siap, coba lagi sebentar.', 'error');
      return;
    }
    if (typeof html2pdf === 'undefined') {
      AH.utils.showToast('Modul PDF belum siap, coba lagi sebentar.', 'error');
      return;
    }

    var hasTable = Array.isArray(transactions) && transactions.length > 0;

    var tableHtml = '';
    if (hasTable) {
      var rows = transactions.map(function (t) {
        return (
          '<tr>' +
            '<td style="padding:7px 9px;border-bottom:1px solid #E8D9C3;">' + AH.utils.escapeHtml(t.tanggalLabel) + '</td>' +
            '<td style="padding:7px 9px;border-bottom:1px solid #E8D9C3;">' + AH.utils.escapeHtml(t.jam) + '</td>' +
            '<td style="padding:7px 9px;border-bottom:1px solid #E8D9C3;">' + AH.utils.escapeHtml(t.cashier) + '</td>' +
            '<td style="padding:7px 9px;border-bottom:1px solid #E8D9C3;text-align:right;font-family:\'Courier New\',monospace;">' + AH.utils.escapeHtml(t.nominalLabel) + '</td>' +
          '</tr>'
        );
      }).join('');

      tableHtml =
        '<div style="margin-top:26px;font-size:14px;font-weight:700;color:#3B2417;">Track Record Transaksi</div>' +
        '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;">' +
          '<thead><tr>' +
            '<th style="text-align:left;padding:7px 9px;border-bottom:2px solid #C1531B;color:#7A5C45;">Tanggal</th>' +
            '<th style="text-align:left;padding:7px 9px;border-bottom:2px solid #C1531B;color:#7A5C45;">Waktu</th>' +
            '<th style="text-align:left;padding:7px 9px;border-bottom:2px solid #C1531B;color:#7A5C45;">Cashier</th>' +
            '<th style="text-align:right;padding:7px 9px;border-bottom:2px solid #C1531B;color:#7A5C45;">Nominal</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>';
    }

    var container = document.createElement('div');
    container.style.width = '700px';
    container.style.background = '#ffffff';
    container.style.padding = '28px';
    container.style.fontFamily = "Arial, 'Segoe UI', sans-serif";
    container.innerHTML =
      '<div style="font-family:Georgia,serif;font-size:20px;font-weight:700;color:#3B2417;margin-bottom:2px;">Angkringan Hore</div>' +
      '<div style="font-size:13px;color:#7A5C45;margin-bottom:20px;">' + AH.utils.escapeHtml(title) + ' — ' + AH.utils.escapeHtml(periodLabel) + '</div>' +
      '<img src="' + imgData + '" style="width:100%;display:block;border:border-radius:8px;" />' +
      tableHtml;

    document.body.appendChild(container);

    function runCapture() {
      html2pdf().set({
        margin: 10,
        filename: filename || 'grafik.pdf',
        image: { type: 'jpeg', quality: 1 },
        html2canvas: {
          scale: 2,
          scrollY: 0,
          backgroundColor: '#ffffff',
          windowHeight: container.scrollHeight
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: hasTable ? 'portrait' : 'landscape' },
        pagebreak: { mode: ['css', 'legacy'] }
      }).from(container).save().then(function () {
        document.body.removeChild(container);
        AH.utils.showToast('PDF grafik berhasil diunduh', 'success');
      }).catch(function (err) {
        console.error('exportChartPDF failed:', err);
        if (container.parentNode) document.body.removeChild(container);
        AH.utils.showToast('Gagal membuat PDF grafik', 'error');
      });
    }

    // The chart image is a base64 data URI (available instantly), but the
    // browser still needs a tick to decode + paint it before it's safe to
    // capture — wait for its own load event before proceeding.
    var img = container.querySelector('img');
    if (img.complete) {
      runCapture();
    } else {
      img.onload = runCapture;
      img.onerror = function () {
        if (container.parentNode) document.body.removeChild(container);
        AH.utils.showToast('Gagal memuat gambar grafik untuk PDF', 'error');
      };
    }
  }

  return { printReceipt: printReceipt, exportReceiptPDF: exportReceiptPDF, exportChartPDF: exportChartPDF };
})();
