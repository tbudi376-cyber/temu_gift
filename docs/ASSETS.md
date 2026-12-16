# ASSETS — Sumber dan Lisensi Aset Temu Waktu Gift

Dokumen ini mencatat seluruh aset (font, ilustrasi, foto, dan audio) yang digunakan di dalam repositori untuk memastikan kepatuhan lisensi serta bebas dari data pribadi nyata.

---

## 1. Font (Self-hosted via `next/font/google`)

Seluruh font diunduh dan dibundel otomatis oleh Next.js saat build (`app/layout.tsx`) tanpa permintaan jaringan ke Google Fonts CDN saat runtime.

| Nama Font | Variabel CSS | Peran | Lisensi | Sumber |
|---|---|---|---|---|
| Plus Jakarta Sans | `--font-sans` | Teks utama dan antarmuka | SIL Open Font License 1.1 | Google Fonts (`next/font/google`) |
| Playfair Display | `--font-serif` | Judul editorial dan kutipan | SIL Open Font License 1.1 | Google Fonts (`next/font/google`) |
| Caveat | `--font-script` | Aksen tulisan tangan dan tanda tangan | SIL Open Font License 1.1 | Google Fonts (`next/font/google`) |
| Fredoka | `--font-playful` | Judul, tombol *chunky*, dan tiket `birthday-story` (`500/600/700`) | SIL Open Font License 1.1 | Google Fonts (`next/font/google`) |

---

## 2. Ilustrasi Demo Lokal (`public/demo/`)

Ilustrasi vektor dibuat orisinal secara internal untuk kebutuhan demo (`demoContent`) tanpa menggunakan karakter pihak ketiga maupun foto pribadi nyata.

| Berkas | Deskripsi | Lisensi | Pembuat / Sumber |
|---|---|---|---|
| `public/demo/birthday-cake.svg` | Ilustrasi vektor kue ulang tahun dengan tiga lilin menyala (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/birthday-picnic.svg` | Ilustrasi vektor piknik sore di taman dengan selimut dan keranjang (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/birthday-sparkler.svg` | Ilustrasi vektor kembang api tangan dan lentera malam hangat (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/anniversary-coffee.svg` | Ilustrasi vektor dua cangkir kopi hangat di meja kayu kafe sore hari (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/anniversary-rain.svg` | Ilustrasi vektor hujan sore lembut dilihat dari balik jendela hangat (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/anniversary-hill.svg` | Ilustrasi vektor perbukitan senja keemasan dengan bangku kayu tenang (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/anniversary-lantern.svg` | Ilustrasi vektor lentera langit malam bercahaya di atas danau tenang (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/greeting-tea.svg` | Ilustrasi vektor teko dan cangkir teh hangat di atas taplak lembut (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/greeting-bouquet.svg` | Ilustrasi vektor buket bunga pastel terbungkus pita hangat (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |

---

## 3. Musik Library (`public/music/`)

Seluruh lagu library di bawah ini disintesis secara lokal dan orisinal khusus untuk proyek Temu Waktu Gift serta didedikasikan ke domain publik (CC0 1.0), tanpa menyalin audio berhak cipta pihak ketiga.

| `track_id` | Judul | Artis | Suasana (`mood`) | Durasi | Berkas | Lisensi | URL Lisensi |
|---|---|---|---|---|---|---|---|
| `tw-hangat-senja` | Hangat Senja | Temu Waktu Studio | Hangat & Tenang | 16 dtk | `public/music/hangat-senja.mp3` | CC0 1.0 / Orisinal Temu Waktu Gift | https://creativecommons.org/publicdomain/zero/1.0/ |
| `tw-langkah-manis` | Langkah Manis | Temu Waktu Studio | Ceria & Ringan | 14 dtk | `public/music/langkah-manis.mp3` | CC0 1.0 / Orisinal Temu Waktu Gift | https://creativecommons.org/publicdomain/zero/1.0/ |

### Panduan Menjalankan `seedDefaultMusicTracks()` & Menambah Lagu Baru

1. **Mengisi lagu bawaan ke tab `Music` (idempoten):**
   - Pastikan `setupDatabase()` sudah dijalankan dan `clasp push` terbaru sudah diunggah.
   - Buka **Apps Script Editor** (`Extensions` -> `Apps Script` dari Google Sheets), pilih fungsi `seedDefaultMusicTracks` di bilah atas, lalu klik **Run**.
   - Fungsi ini memakai `LockService` dan hanya menambahkan baris dari `DEFAULT_MUSIC_ROWS` yang `track_id`-nya belum ada di tab `Music` sehingga aman dijalankan berulang kali tanpa menimpa baris yang sudah ada.
2. **Menambah lagu library baru secara manual:**
   - Simpan berkas MP3 berlisensi bebas redistribusi (mis. CC0 / CC-BY dengan atribusi jelas, disarankan `< 250 KB` untuk loop pendek atau dioptimalkan untuk web) ke `public/music/<nama-file>.mp3`.
   - Catat judul, pembuat, sumber, lisensi redistribusi, dan URL lisensi pada tabel di dokumen ini.
   - Tambahkan baris baru pada tab `Music` di Google Sheets dengan kolom `track_id`, `title`, `artist`, `license_source`, `license_url`, `file_path` (`/music/<nama-file>.mp3`), `mood`, `duration_sec`, dan `is_active` (`TRUE`), lalu rebuild/deploy ulang frontend agar berkas di `public/music/` ikut terpaket di `out/music/`.

---

## 4. Gambar Open Graph Statis (`public/og/`) & Ikon Aplikasi (`app/`)

Gambar pratinjau tautan Open Graph / Twitter Card dan ikon situs dibuat secara internal dengan palet resmi preset `rose` (`DESIGN.md`) dan bebas dari data atau foto pribadi nyata.

| Berkas | Dimensi | Deskripsi | Lisensi | Pembuat / Sumber |
|---|---|---|---|---|
| `public/og/og-default.png` | `1200×630` PNG | Gambar pratinjau OG generik Temu Waktu Gift (palet `rose`, ilustrasi amplop terbuka & pita tanpa data pribadi) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `app/icon.svg` | `32×32` viewBox SVG | Ikon tab/favicon Temu Waktu Gift (palet `rose`, amplop tertutup dengan aksen segel tanpa aset eksternal) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
