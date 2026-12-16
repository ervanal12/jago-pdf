# Jago PDF

Pembaca + editor PDF untuk percetakan (Windows & Linux). Semua proses berjalan lokal, tanpa internet.

## Menjalankan dari kode sumber
```
npm install
npm start          # jalankan aplikasi
npm test           # uji operasi PDF (imposisi, wizard, stempel, gabung, kompres)
```

## Membuat installer
- **Otomatis lewat GitHub (disarankan):** dorong tag versi, mis. `git tag v1.0.0` lalu `git push origin v1.0.0`.
  Workflow `.github/workflows/build.yml` membangun installer Windows (.exe) dan Linux (.AppImage, .deb) lalu melampirkannya di halaman *Releases*.
  Bisa juga dijalankan manual: tab *Actions* → *build* → *Run workflow* (hasil ada di bagian *Artifacts*).
- **Di komputer sendiri:** `npm run dist:win` (jalankan di Windows) atau `npm run dist:linux` (jalankan di Linux). Hasil di folder `dist/`.

## Menu klik kanan
- **Windows**: installer NSIS memasangnya otomatis. Untuk versi portabel/folder, jalankan `Pasang-Menu-Klik-Kanan.bat` dari folder aplikasi (tanpa admin).
- **Linux**: `linux-integration/install.sh /jalur/Jago-PDF.AppImage` (Nautilus, Dolphin, Nemo, Thunar).

## Untuk agen AI / pengembang
Baca `AGENTS.md` (struktur, aturan kerja, batasan yang diketahui).
Pustaka: pdf-lib (MIT), PDF.js (Apache-2.0), Electron (MIT).
