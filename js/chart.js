/* ==========================================================================
   chart.js — Chart.js wrapper (theme-consistent line charts, in-place updates)
   Namespace: AH.charts
   ========================================================================== */
window.AH = window.AH || {};

AH.charts = (function () {
  var instances = {}; // canvasId -> Chart instance

  var PALETTE = {
    omset: '#C1531B',
    parking: '#5E7C44',
    tips: '#C28A2E'
  };

  function baseDataset(label, data, colorKey) {
    var color = PALETTE[colorKey] || '#C1531B';
    return {
      label: label,
      data: data,
      borderColor: color,
      backgroundColor: color + '22',
      pointBackgroundColor: color,
      pointBorderColor: '#fff',
      pointBorderWidth: 1.5,
      pointRadius: 3,
      pointHoverRadius: 5,
      borderWidth: 2.5,
      tension: 0.35,
      fill: true
    };
  }

  /**
   * Render (or update in place) a line chart.
   * datasetsSpec: [{ label, data: number[], colorKey }]
   */
  function renderLineChart(canvasId, labels, datasetsSpec) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;

    var datasets = datasetsSpec.map(function (d) {
      return baseDataset(d.label, d.data, d.colorKey);
    });

    if (instances[canvasId]) {
      var chart = instances[canvasId];
      chart.data.labels = labels;
      chart.data.datasets = datasets;
      chart.update();
      return chart;
    }

    var ctx = canvas.getContext('2d');
    var newChart = new Chart(ctx, {
      type: 'line',
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#3B2417',
            titleFont: { family: "'Plus Jakarta Sans', sans-serif" },
            bodyFont: { family: "'JetBrains Mono', monospace" },
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: function (ctx) {
                return ctx.dataset.label + ': ' + AH.utils.formatRupiah(ctx.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11, family: "'Plus Jakarta Sans', sans-serif" }, color: '#A78A6F' }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#EFE3D0' },
            ticks: {
              font: { size: 11, family: "'JetBrains Mono', monospace" },
              color: '#A78A6F',
              callback: function (val) { return AH.utils.formatRupiah(val); }
            }
          }
        }
      }
    });
    instances[canvasId] = newChart;
    return newChart;
  }

  function destroy(canvasId) {
    if (instances[canvasId]) {
      instances[canvasId].destroy();
      delete instances[canvasId];
    }
  }

  /** Returns a PNG data URL of the chart's current rendering, or null if not yet rendered. */
  function toImage(canvasId) {
    var chart = instances[canvasId];
    return chart ? chart.toBase64Image() : null;
  }

  return { renderLineChart: renderLineChart, destroy: destroy, toImage: toImage, PALETTE: PALETTE };
})();
