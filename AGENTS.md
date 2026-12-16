# AGENTS.md — Jago PDF

Aplikasi desktop Windows + Linux (Electron): pembaca/editor PDF untuk percetakan — edit langsung, tanda tangan, imposisi (booklet, wizard Step & Repeat / N-up gaya Acrobat),
gabung/konversi/kompres, cetak langsung dengan pratinjau, kalkulator cetak, Beranda dengan pratinjau isi PDF. Semua proses LOKAL, tanpa internet.
Bahasa antarmuka: Indonesia. Balas pengguna dalam bahasa Indonesia, dengan bahasa sederhana (pengguna pemula).

## Cara kerja yang diminta pemilik proyek (WAJIB)
1. Ubah HANYA yang diminta. Jangan merapikan/menulis ulang kode lain, jangan hapus kode tanpa bertanya. Utamakan file/fungsi BARU daripada mengubah yang lama.
2. Sebelum mengedit: tulis rencana singkat (apa yang diubah, apa yang tidak disentuh), lalu TUNGGU persetujuan "ok".
3. Tes dulu (gagal), baru kode (lulus). Setelah itu lihat hasilnya dengan mata (tangkapan layar), jangan hanya percaya "tanpa error".
4. Jangan menyatakan selesai sebelum menjalankan `npm test` dan tes Electron yang relevan dan melihat hasilnya.
5. Windows DAN Linux harus sama-sama jalan. Bila sesuatu hanya teruji di satu sistem, katakan terus terang.
6. Jangan menambah dependency tanpa izin.

## Perintah
- `npm install` · `npm start` · `npm test` (ops, burn, layout, gang — semua Node murni)
- Tes Electron (Linux tanpa layar): `xvfb-run -a node_modules/.bin/electron test/<nama>.js --no-sandbox --disable-gpu`
  `smoke` (umum) · `wizard` (3 langkah) · `print` (cetak ke PDF) · `autosave` · `closeguard` (`KT_SCENARIO=discard|save|cancelsave|hang|nodocs`) · `about` · `screens`
  Di Windows tes-tes ini perlu disesuaikan (xvfb tidak ada); jalankan langsung dengan `npx electron test/<nama>.js`.
- Build lokal: `npm run dist:win` (di Windows) · `npm run dist:linux`. CI: `.github/workflows/build.yml` (tag `v*` → installer masuk halaman Releases).
- Jangan `pkill -f electron` dari dalam skrip yang namanya memuat kata electron (membunuh dirinya sendiri).

## Arsitektur (tanpa bundler/framework, tetap sederhana)
- `main.js` proses utama: single-instance, argumen `--cmd=merge|convert|compress|open` dikumpulkan 700 ms, IPC berkas, cetak, penahan tombol X (`close-request`/`close-ack`/`close-now`, paksa tutup 3 dtk bila renderer macet), cadangan otomatis (`recovery-*` di userData/recovery).
- `preload.js` jembatan `window.kt` (contextBridge). Renderer TIDAK punya akses Node.
- `lib/*.js` operasi PDF murni, dipasang ke `globalThis.KT`; jalan di Node (tes) dan renderer. Urutan muat: core → layout → color → impose → gang → tools → burn.
  `core` ukuran kertas, `units()/place()`, crop marks lama · `layout` autoGrid/cutMarks lama/printLayout · `color` mode warna cetak · `impose` booklet, nup/stepRepeat LAMA (tidak dipanggil menu lagi), join, manual, shuffle, trim, bleed, size, tile ·
  `gang` mesin wizard: `gangLayout` (tata letak murni), `gangMarks` (geometri garis potong 5 gaya + bingkai), `gang` (pembuat PDF) · `tools` pageTool, info, insert, sample, stamp, tape, peel, merge, compress · `burn` objek editor → PDF.
- `renderer/js/`: `util` (h(), modal, openForm, store) · `docs` (Docs, undo, commit/flush) · `viewer` · `editor` · `tools-ui` (TOOLDEFS; entri `nup` & `step` bertanda `wizard:true` → `Wizard.open`) · `wizard` (3 langkah) · `files` · `print` · `closeguard` · `autosave` · `calc` · `home` · `main` (Shell, menu, Tentang).
- Logo: `renderer/assets/jago-pdf-{icon,stack,side}-fit.svg`; ikon aplikasi `build/icon.png` + `build/icon.ico`. `build/afterPack.js` menanam ikon ke .exe memakai `resedit` (tanpa Wine). `side-fit` belum dipakai.
- Vendor: `renderer/vendor/` (pdf-lib 1.17.1, pdfjs-dist 3.11.174 UMD). Jangan naikkan pdfjs ke v4 tanpa menyesuaikan pemuatan (ESM).

## Aturan teknis
- Tanpa `innerHTML` untuk data dinamis (pakai `h()`); CSP ketat di `index.html`; tanpa CDN/jaringan.
- Alat PDF = fungsi `(bytes, opsi) => bytes` di `lib/`, dibungkus `Docs.apply(label, fn)` agar bisa di-undo.
- Koordinat objek editor: titik PDF, y ke bawah, ruang halaman yang TERLIHAT; `burn.js` mengonversi. Uji halaman rotasi 90/180/270 bila menyentuhnya.
- Penanda yang bisa dilepas: marked content `/KT_TEXT|KT_TAPE|KT_MARKS BMC … EMC` (`KT.peel`). Jangan buat EMC bersarang.
- `embedPages` tidak menerapkan /Rotate: selalu lewat `units()` + `place()`.
- Tata letak: `#app` flex kolom, `#main` flex; ada `[hidden]{display:none!important}`. Jangan kembali ke CSS grid (pernah membuat Beranda kosong).
- Garis potong: jarak negatif = di dalam halaman, positif = di luar. Jarak antar halaman 0 → 1 garis potong; > 0 → 2 garis.
- Cetak: halaman dirender ke JPEG lalu lewat sistem cetak Chromium. "Simulasi CMYK" hanya mengubah tampilan; printer tetap menerima RGB.

## Batasan yang diketahui / daftar kerja
1. Belum diuji di Windows sungguhan (aplikasi, installer NSIS `build/installer.nsh`, menu klik kanan, ikon .exe). Skrip NSIS sudah lolos kompilasi di Linux, tetapi belum pernah dijalankan.
2. Pratinjau thumbnail di Windows Explorer belum ada (butuh ekstensi shell native); yang ada hanya Beranda di dalam aplikasi.
3. "Edit teks" = tutup putih + teks baru; tidak mendeteksi huruf tebal; teks asli tetap ada (bukan redaksi sungguhan). Tanda tangan hanya gambar.
4. Kompres: hanya gambar DCT dan Flate mentah 8-bit; belum CMYK/Indexed/JBIG2; belum downsample berdasarkan DPI.
5. Cetak ke printer fisik belum teruji; kertas campuran ukuran bisa memakai ukuran halaman pertama.
6. Gaya garis potong 2–5 buatan sendiri; bandingkan dengan Acrobat/Quite Imposing bila ada tangkapan layar. Wizard belum punya preset; "Override common preferences" tidak ditiru.
7. Kode lama belum dibersihkan: `KT.nup`, `KT.stepRepeat`, `KT.cutMarks` dan helper `MARK_FIELDS`/`gridInfo` di `tools-ui.js` tidak dipakai UI (masih diuji). Hapus hanya bila pemilik setuju.
8. Warna aksen UI hijau tosca, belum diselaraskan dengan logo indigo-oranye. Info versi file .exe menampilkan versi Electron.
9. PDF berpassword dan PDF sangat besar (>1000 halaman) belum dioptimalkan. Undo hanya di memori (15 langkah).

Built with Clone Twist skill — dibuat oleh Ervan Alfian
