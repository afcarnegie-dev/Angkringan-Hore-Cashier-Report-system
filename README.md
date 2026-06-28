# Angkringan Hore — Cashier Report System

Aplikasi pencatatan operasional harian Angkringan Hore. 100% client-side
(HTML/CSS/Vanilla JS), database lokal dengan IndexedDB, offline-first PWA.
Tidak ada backend/server.

## Cara Menjalankan

**Disarankan: jalankan lewat local web server**, bukan double-click
`index.html` langsung. Beberapa browser (terutama Chrome versi baru)
membatasi IndexedDB & Service Worker saat dibuka lewat `file://`.

Pilih salah satu cara berikut (semua tanpa instalasi rumit):

- **VS Code**: klik kanan `index.html` → "Open with Live Server"
- **Python** (jika tersedia di komputer Anda):
  ```
  cd angkringan-hore
  python3 -m http.server 8080
  ```
  lalu buka `http://localhost:8080` di browser.
- **Node**: `npx serve .` di dalam folder project.

Setelah dibuka sekali secara online (untuk memuat Chart.js & html2pdf.js
dari CDN), Service Worker akan menyimpan semuanya ke cache sehingga
aplikasi bisa dipakai offline pada kunjungan berikutnya.

## Login

| Role       | Username  | Password      | Hak Akses                                                              |
|------------|-----------|---------------|-------------------------------------------------------------------------|
| Admin      | inziana   | inziana2405   | Input/Simpan/Print/PDF + Edit & Hapus data (Rekap Bulanan)             |
| Supervisor | asyrof    | asyrof3181    | Sama seperti Admin: Input/Simpan/Print/PDF + Edit & Hapus (Rekap Bulanan) |
| Cashier    | kristin   | kristin3928   | Input/Simpan/Print/PDF saja — tidak bisa Edit/Hapus data               |

Nama Admin & Supervisor pada struk cetak (kolom "Admin" / "Supervisor") selalu
mengambil nama tetap dari akun login di atas — bukan dari sesi yang sedang
aktif. Jadi meskipun yang menekan tombol Simpan adalah Cashier, struk tetap
menampilkan nama Admin & Supervisor yang sebenarnya.

## Ganti Username/Password (tanpa coding)

Ada menu **"Kelola Akun"** di sidebar (hanya terlihat untuk login Admin).
Di situ Admin bisa mengubah nama, username, dan password untuk ketiga akun
(Admin/Supervisor/Cashier) — berguna kalau ada karyawan yang resign dan
kredensialnya perlu diganti. Tidak perlu edit kode sama sekali; tinggal klik
"Ubah Kredensial", isi yang baru, simpan. Ada juga tombol "Kembalikan ke
Default" kalau suatu saat ingin reset ke kredensial bawaan.

⚠️ Catatan: perubahan ini tersimpan di browser tempat mengubahnya (localStorage).
Kalau aplikasi dibuka dari beberapa komputer berbeda, lakukan perubahan dari
komputer yang dipakai untuk login sehari-hari, supaya konsisten.

## ⚠️ logo.png — Placeholder

Karena belum ada file logo yang dikirim, `logo.png` saat ini adalah
**logo sementara** (badge bulat "AH") yang dibuat otomatis agar aplikasi
tetap tampil rapi. Begitu Anda mengirim logo aslinya:

1. Ganti file `logo.png` di folder root project dengan logo asli Anda.
2. Gunakan nama file yang sama (`logo.png`) dan idealnya persegi (mis. 512×512px)
   agar tampil bagus di sidebar, halaman login, dan ikon PWA.
3. Tidak perlu mengubah kode apa pun — semua referensi sudah memakai nama `logo.png`.

## Struktur Project

Sesuai permintaan, dengan satu tambahan kecil (`sw.js`) yang diperlukan
agar PWA benar-benar bisa offline:

```
/angkringan-hore
├── index.html
├── manifest.json
├── logo.png            ← placeholder, ganti dengan logo asli
├── sw.js                ← service worker (untuk caching offline)
├── css/
│   ├── style.css        (global: tema, login, sidebar, komponen)
│   ├── dashboard.css
│   ├── omset.css
│   ├── parking.css
│   ├── tips.css
│   └── rekap.css
└── js/
    ├── app.js            (router, login flow, reset harian otomatis)
    ├── auth.js           (login, session, role)
    ├── db.js             (IndexedDB helper, stores: omset/parking/tips)
    ├── dashboard.js
    ├── omset.js
    ├── parking.js
    ├── tips.js
    ├── rekap.js
    ├── chart.js          (wrapper Chart.js)
    ├── pdf.js            (print + export PDF)
    └── utils.js          (format rupiah, tanggal, toast, validasi)
```

Setiap file JS menambahkan namespace-nya sendiri ke `window.AH`
(`AH.db`, `AH.auth`, `AH.omset`, dst). Pakai script tag biasa (bukan
ES module) agar tetap aman dijalankan langsung dari `file://` tanpa
masalah CORS module.

## Catatan Teknis

- **Chart.js** dan **html2pdf.js** dimuat dari CDN (sesuai permintaan
  teknologi). Service worker menyimpan keduanya ke cache setelah
  pemuatan pertama agar tetap berfungsi offline selanjutnya.
- **Reset harian**: dashboard tidak benar-benar menghapus data jam 00:00 —
  kartu "Hari Ini" otomatis menghitung ulang dari tanggal yang sedang
  berjalan, sehingga begin hari baru kartunya otomatis kembali ke 0 tanpa
  kehilangan histori. App mengecek pergantian tanggal setiap 20 detik.
- **Cetak struk**: ukuran kertas thermal 58mm (sesuai preferensi Anda).
- **Edit/Hapus data** hanya tersedia untuk Admin, lewat tombol
  "Edit as Admin" di halaman Rekap Bulanan.
