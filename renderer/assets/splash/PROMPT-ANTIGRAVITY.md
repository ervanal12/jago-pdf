# Tugas: pasang splash screen animasi "Jago PDF"

Saya melampirkan `splash.html` (satu file, tanpa library luar, tanpa font luar). Itu sudah jadi dan jangan ditulis ulang.

## Yang harus kamu lakukan
1. Cek dulu framework aplikasi desktop di proyek ini (Electron, Tauri, Qt/PySide, WPF/WinForms, atau lainnya). Sesuaikan langkah di bawah dengan framework itu. Sebutkan hasil cek-mu sebelum mulai menulis kode.
2. Taruh `splash.html` di folder aset aplikasi.
3. Buat jendela splash: ukuran **640x400 px**, tanpa bingkai (frameless), di tengah layar, tanpa tombol di taskbar, tidak bisa di-resize, latar putih. Muat `splash.html` dengan parameter `?manual=1` supaya animasi demo mati dan dikendalikan aplikasi.
4. Jendela utama dibuat tersembunyi dulu. Tampilkan hanya setelah splash selesai.
5. Hubungkan progress ke proses start-up yang asli, bukan timer palsu. Panggil di jendela splash:
   `jagoSplash.setProgress(persen, "teks status")`
   dengan persen 0 sampai 100. Contoh pembagian: mesin PDF 0-25, memuat plugin 25-80, kalkulator cetak dan pengaturan 80-100. Progress hanya boleh naik, tidak turun.
6. Saat persen mencapai 100, splash fade out sendiri lalu mengirim event `splash:done` (atau memanggil `jagoSplash.onDone`). Pakai itu untuk menutup splash dan menampilkan jendela utama.
7. Tampilkan splash minimal 1,2 detik supaya animasinya tidak berkedip kalau start-up sangat cepat.
8. Pastikan tajam di layar HiDPI/scaling 125% dan 150%.

## Aturan
- Ubah hanya yang diperlukan untuk splash ini. Kode lain yang sudah jadi jangan diubah, walaupun mirip.
- Jangan mengubah isi `splash.html` selain lewat API di atas.
- Setelah selesai, jelaskan file apa saja yang kamu ubah dan cara mengetes. Mode tes: buka `splash.html` tanpa `?manual=1` untuk melihat simulasi.
