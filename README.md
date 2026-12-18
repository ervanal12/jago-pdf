<p align="center">
  <img src="renderer/assets/jago-pdf-stack-fit.svg" alt="Logo Jago PDF" width="220">
</p>

<h1 align="center">Jago PDF</h1>

<p align="center">
  <b>Pembaca, Editor, dan Alat Imposisi PDF untuk Percetakan & Perkantoran</b><br>
  Berjalan 100% lokal di komputer Anda tanpa internet — untuk Windows dan Linux.
</p>

<p align="center">
  <a href="https://github.com/ervanal12/jago-pdf/releases/latest">
    <img src="https://img.shields.io/github/v/release/ervanal12/jago-pdf?label=Unduh%20Rilis%20Terbaru&color=3d1fd1&style=for-the-badge" alt="Unduh Rilis Terbaru">
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-ff5c39?style=for-the-badge" alt="Platform Windows dan Linux">
  <img src="https://img.shields.io/badge/Proses-100%25%20Lokal%20%2F%20Offline-16a34a?style=for-the-badge" alt="100% Offline">
  <img src="https://img.shields.io/badge/Lisensi-MIT-585b75?style=for-the-badge" alt="Lisensi MIT">
</p>

---

## Fitur Utama

- **Baca & Edit PDF Langsung**
  - Tambah teks dengan pilihan **font standar PDF** maupun **seluruh font yang terinstall di komputer**, lengkap dengan **Tebal (`B`)**, **Miring (`I`)**, dan **Garis Bawah (`U`)**.
  - Edit teks asli (tutup putih + teks baru), kotak, sorot, garis, sisipkan gambar, dan **tanda tangan visual** (gambar langsung, ketik, atau unggah gambar).
  - Alat **Tangan** untuk menggeser dokumen dengan mulus, pencari teks, dan panel thumbnail halaman.
- **Crop Pages (Pangkas Halaman) ala Acrobat + Fitur Tambahan**
  - **Mode Margin**: atur Atas/Bawah/Kiri/Kanan, pilihan kotak (`CropBox`, `TrimBox`, `BleedBox`, `ArtBox`), kunci proporsi, buang margin putih otomatis, serta **Ubah ukuran halaman** (ukuran tetap & kustom).
  - **Mode Bebas**: geser dan tarik area potong langsung dengan mouse.
  - **Mode Perspektif (4 Sudut)**: meluruskan foto dokumen/kartu miring yang baru dikonversi menjadi PDF.
- **Imposisi Percetakan**
  - **Wizard 3 langkah Step & Repeat / N-up** dengan hitung tata letak otomatis, pratinjau langsung, bingkai halaman, dan **5 gaya garis potong** (termasuk garis potong tepi luar + celah dalam antar halaman / tanda `+` saat tanpa jarak).
  - **Booklet** (jilid kawat & signature), gabung dua halaman, imposisi manual, acak halaman genap/ganjil, cut & stack, pangkas & geser, bleed, ubin poster (tile), dan cerminkan halaman.
- **Gabung, Konversi, Kompres & Cetak**
  - Gabungkan banyak berkas jadi satu PDF, ubah gambar (JPG/PNG) ke PDF tanpa kompres ulang, kompres PDF, serta cetak langsung dengan pratinjau dan mode warna (asli, hitam-putih, simulasi CMYK).
- **Kalkulator Cetak & Nota**
  - Menghitung otomatis halaman hitam-putih dan tingkat warna, estimasi harga, nota cetak, dan ekspor CSV.
- **Pengaturan & Integrasi Sistem**
  - Ubah **satuan ukuran halaman** (`mm`, `cm`, `in`, `pt`, `px`), **6 tema tampilan**, dan **pintasan keyboard kustom** sesuai kebiasaan kerja Anda.
  - **Pratinjau thumbnail halaman 1 PDF di Windows Explorer** dengan logo kecil Jago PDF di sudut kanan bawah, menu klik kanan Windows & Linux, serta cadangan otomatis (*autosave*).

---

## Privasi

Seluruh pemrosesan berkas berjalan **100% lokal di komputer Anda**. Jago PDF tidak memerlukan koneksi internet dan tidak mengirim dokumen atau data pengguna ke server mana pun.

---

## Menjalankan dari Kode Sumber (Untuk Pengembang)

Pastikan [Node.js](https://nodejs.org/) sudah terpasang, lalu jalankan:

```bash
git clone https://github.com/ervanal12/jago-pdf.git
cd jago-pdf
npm install
npm start          # jalankan aplikasi
npm test           # jalankan seluruh tes otomatis
```

### Membangun Installer Sendiri

- **Otomatis lewat GitHub Actions (Disarankan):**
  Dorong tag versi baru (mis. `v1.0.1`), maka workflow [build.yml](.github/workflows/build.yml) otomatis membangun installer Windows (`.exe`) dan Linux (`.AppImage` & `.deb`) lalu melampirkannya ke halaman **Releases**:
  ```bash
  git tag v1.0.1
  git push origin v1.0.1
  ```
- **Lokal di komputer sendiri:**
  - Windows: `npm run dist:win` (hasil di folder `dist/`)
  - Linux: `npm run dist:linux` (hasil di folder `dist/`)

### Integrasi Menu Klik Kanan & Thumbnail
- **Windows**: installer `.exe` memasang menu klik kanan dan thumbnail Windows Explorer secara otomatis. Untuk memasang/melepas thumbnail secara manual dari kode sumber, jalankan `npm run thumb:install` atau `npm run thumb:uninstall`.
- **Linux**: jalankan `linux-integration/install.sh /jalur/Jago-PDF.AppImage` (mendukung Nautilus, Dolphin, Nemo, dan Thunar).

---

## Teknologi & Lisensi

Dikembangkan oleh **Ervan Alfian** dengan pustaka sumber terbuka:
- [pdf-lib](https://pdf-lib.js.org/) (Lisensi MIT)
- [PDF.js](https://mozilla.github.io/pdf.js/) (Lisensi Apache-2.0)
- [Electron](https://www.electronjs.org/) (Lisensi MIT)

Untuk pengembang atau kontributor, baca panduan arsitektur di [AGENTS.md](AGENTS.md).

---

## Unduh & Pemasangan (Download)

Pilih installer sesuai sistem operasi Anda pada halaman rilis terbaru:

| Sistem Operasi | Format Berkas | Tautan Unduh |
|---|---|---|
| **Windows 10 / 11 (64-bit)** | Installer `.exe` (`Jago-PDF-Setup-*.exe`) | [**Unduh untuk Windows →**](https://github.com/ervanal12/jago-pdf/releases/latest) |
| **Linux (64-bit)** | `.AppImage` / `.deb` | [**Unduh untuk Linux →**](https://github.com/ervanal12/jago-pdf/releases/latest) |

### Panduan Pemasangan Singkat (Windows)
1. Unduh file **`Jago-PDF-Setup-*.exe`** dari tautan [**Rilis Terbaru**](https://github.com/ervanal12/jago-pdf/releases/latest).
2. Jalankan file installer tersebut. *(Jika muncul peringatan biru **Windows protected your PC / SmartScreen** karena aplikasi belum memiliki sertifikat tanda tangan digital berbayar, klik **More info** → **Run anyway**.)*
3. Centang persetujuan **Syarat dan Ketentuan**, lalu ikuti langkah pemasangan sampai selesai. Jika Jago PDF versi sebelumnya sudah terpasang, installer akan otomatis menawarkan opsi **Perbarui (Update) aplikasi**.
