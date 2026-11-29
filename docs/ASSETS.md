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

---

## 2. Ilustrasi Demo Lokal (`public/demo/`)

Ilustrasi vektor dibuat orisinal secara internal untuk kebutuhan demo (`demoContent`) tanpa menggunakan karakter pihak ketiga maupun foto pribadi nyata.

| Berkas | Deskripsi | Lisensi | Pembuat / Sumber |
|---|---|---|---|
| `public/demo/birthday-cake.svg` | Ilustrasi vektor kue ulang tahun dengan tiga lilin menyala (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/birthday-picnic.svg` | Ilustrasi vektor piknik sore di taman dengan selimut dan keranjang (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |
| `public/demo/birthday-sparkler.svg` | Ilustrasi vektor kembang api tangan dan lentera malam hangat (viewBox `0 0 800 600`) | Hak cipta milik proyek Temu Waktu Gift (aset orisinal internal) | Dibuat orisinal untuk Temu Waktu Gift |

---

## 3. Musik Library (`public/music/`)

- **Status Fase 1:** Folder `public/music/` saat ini **kosong**.
- Tidak ada berkas audio pihak ketiga yang disalin ke repositori pada fase ini. Penambahan lagu library pada fase berikutnya wajib disertai pencatatan sumber, lisensi redistribusi, dan URL lisensi di dokumen ini serta tab `Music`.
