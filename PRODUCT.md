# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Pembeli**: Orang yang memesan dan menyusun isi **gift** untuk pasangan, teman, atau keluarga tanpa perlu membuat akun. Membutuhkan alur pengisian dari HP yang cepat (< 10 menit untuk 6 foto), tidak hilang saat halaman dimuat ulang, dan menghasilkan tautan pribadi yang rapi serta membanggakan untuk dibagikan.
- **Penerima**: Orang yang menerima satu tautan **gift** melalui WhatsApp dan membukanya lewat WhatsApp in-app browser (Android kelas menengah atau iOS Safari) tanpa menginstal aplikasi apa pun. Mengalami momen emosional secara bertahap lewat rangkaian **scene**.
- **Admin**: Pengelola tunggal yang memverifikasi bukti pembayaran manual, meninjau konten melalui **Preview** ber-watermark, mengaktifkan **order**, serta mengelola siklus hidup **gift** langsung dari Google Sheets (*Temu Waktu Gift DB*) melalui menu Apps Script tanpa web admin terpisah pada v1.

## Product Purpose

**Temu Waktu Gift** adalah lini produk hadiah digital personal berbasis tautan di bawah brand payung **Temu Waktu** (terpisah dari lini pertama *Undangan Digital*). Pembeli memilih **template**, mengisi konten personal (teks, foto, kuis, dan musik), melihat **Preview** ber-watermark, lalu menyelesaikan pembayaran satu **paket** sekali bayar (kisaran Rp25.000–50.000 per tautan). Setelah admin menyetujui, **gift** aktif selama **Masa Aktif** 1 tahun (diikuti **Masa Tenggang** 30 hari) sebagai pengalaman web bertahap yang dapat dibuka penerima lewat satu tautan pribadi. Struktur data dan antarmuka `GiftApi` disiapkan agar dapat berkembang menuju model *self-serve* penuh di masa depan tanpa membangun ulang mesin render.

## Positioning

- **Tanpa akun, cepat dari HP**: Pembeli menyusun **gift** dari perangkat seluler melalui formulir bertahap tanpa pendaftaran, lalu melanjutkan atau mengubah draf melalui **Tautan Kelola** bertoken rahasia selama **order** belum aktif.
- **Template berbasis data dengan urutan scene terkunci**: Memisahkan data konten (`gift.json`) dari komponen **scene**, dengan urutan **scene** tetap per **template** dan beberapa **scene** opsional yang dapat dimatikan pembeli.
- **Privasi dan keamanan bawaan pada tautan pribadi**: Tautan menggunakan `public_id` acak atau slug kustom dengan `X-Robots-Tag: noindex, nofollow`, gambar Open Graph generik bertema **template** tanpa membocorkan nama/foto **gift**, serta verifikasi password opsional di server sehingga konten dan ID file foto tidak dikirim ke browser sebelum **Unlock Token** diterbitkan.
- **Arsitektur biaya operasional nol yang dapat ditukar**: Berjalan di atas Cloudflare Pages (`output: 'export'`), Google Apps Script, Google Sheets, dan Google Drive di belakang lapisan `lib/api/` (`GiftApi`), sehingga dapat dipindahkan ke backend lain (misalnya Cloudflare D1 + R2 atau Supabase) tanpa menyentuh UI.

## Operating Context

- **Perangkat dan jaringan utama**: HP Android kelas menengah dan iOS Safari melalui WhatsApp in-app browser pada koneksi seluler yang kecepatannya tidak selalu stabil.
- **Karakter latensi API**: Hasil uji Spike (c) Fase 0 mencatat jeda panggilan pertama (*cold start*) Apps Script sebesar `1.791–3.341 ms` di browser. Pembukaan **gift** di `/g` wajib mengembalikan seluruh data dalam satu panggilan tunggal `getGift` (tanpa panggilan berantai) dan ditutupi layar pembuka/pemuatan yang wajar agar momen penerima tidak terasa terputus.
- **Alur operasional lintas rute**:
  - Publik & katalog: `/`, `/demo/[templateId]`, `/syarat`, `/privasi` (dapat diindeks mesin pencari).
  - Alur pembeli: `/pesan/[templateId]`, `/pesan/sukses`, `/kelola/[kode]`, `/preview/[kode]`, `/lacak/[kode]` (`noindex`).
  - Penerima: `/g/[slug]` (`noindex`), dipetakan oleh Cloudflare Pages (`trailingSlash: false` dan rewrite `/g/* /g 200`, dst.).
  - Admin: Google Sheet *Temu Waktu Gift DB* dengan menu kustom Apps Script (*Setujui*, *Tolak*, *Perpanjang*, *Tangguhkan/Aktifkan kembali*, *Hapus permanen*, *Buat kode pengujian*) dan tab *Audit*, *Orders*, *Gifts*, *Assets*, *Music*, *Reports*, dan *Settings*.
- **Bahasa dan kamus domain**: Seluruh teks UI berbahasa Indonesia dengan nada santai namun sopan, mengikuti kamus istilah baku pada `CONTEXT.md` (termasuk membedakan **Pembeli**, **Penerima**, **Admin**, **Gift**, **Template**, **Scene**, **Tema**, **Paket**, **Order**, **Kode Order**, **Tautan Kelola**, **Preview**, **Unlock Token**, **Masa Aktif**, dan **Masa Tenggang**).

## Capabilities and Constraints

### Kapabilitas Terkonfirmasi (v1)
- **Tiga Template Awal** (`docs/TEMPLATES.md`):
  1. `birthday-story`: ceria, sinematik antar **scene** (`unlock` bila berpassword, `intro`, `quiz` opsional, `letter` opsional, `finale` dengan foto polaroid dan konfeti).
  2. `anniversary`: romantis, bercerita saat scroll (`loading`, `hook`, `hero`, `timeline` 3–8 momen, `gallery` opsional, `letter` opsional, `interactive` + `preClosing` opsional dengan tombol penghindar, `closing`).
  3. `greeting-lite`: ringan, bersih, ringkas untuk ucapan umum (`unlock` bila berpassword, `cover` sesuai `occasion`, `message`, `photos` opsional hingga 4 foto, `closing`).
- **Lima Preset Tema & Tiga Gaya Gerak** (`docs/TEMPLATES.md` §4): `rose`, `midnight-gold`, `sage`, `sunset`, `ocean` dengan gaya gerak `calm`, `playful`, dan `cinematic`. Seluruh **template** wajib mendukung seluruh preset **tema**.
- **Kuota Media & Musik**: Maksimal 12 foto (`birthday-story`, `anniversary`) atau 4 foto (`greeting-lite`), dikompres di browser sebelum diunggah (target produksi ≤ 400 KB, format JPEG/PNG/WebP diverifikasi ulang di Apps Script). Musik berasal dari library bebas royalti statis (`/public/music/`) atau embed resmi Spotify/YouTube yang divalidasi host-nya di server (tanpa unggah MP3 bebas).
- **Siklus Hidup & Moderasi**: **Preview** ber-watermark diagonal + banner belum aktif, pembuktian pembayaran manual (QRIS/transfer ke folder Drive tidak dibagikan), penghitung dibuka (`view` terdeduplikasi 30 menit), tombol laporkan penerima, serta cron harian untuk pembersihan draf kedaluwarsa (default 7 hari), transisi `active` → `expired` setelah **Masa Aktif**, dan penghapusan permanen setelah **Masa Tenggang** (termasuk `Drive.Files.remove`).

### Batas Teknis Wajib
- Next.js 16 static export (`output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`): tanpa Route Handler, Server Action, middleware, `next/image` optimizer, atau OG dinamis.
- Tailwind CSS v4, Framer Motion, dan `lucide-react`; GSAP dimuat **dinamis hanya di template `anniversary`** (mulai Fase 4), tidak boleh masuk ke bundel `birthday-story` atau `greeting-lite`.
- Font dimuat **hanya melalui `next/font/google`** (bundel `.woff2` lokal, 0 permintaan ke CDN eksternal), maksimal 3 pasangan font. Tidak ada script, CSS, atau font dari CDN.
- Tidak ada `dangerouslySetInnerHTML`. Semua masukan pengguna berupa teks biasa dan divalidasi ulang di endpoint publik Apps Script (`POST text/plain;charset=utf-8`).
- Tidak ada data pribadi nyata (nama, foto, surat, lagu) di dalam repo; seluruh konten `/demo/[templateId]` wajib fiktif.
- Hormati `prefers-reduced-motion`; pemutaran audio hanya dimulai setelah interaksi ketukan pertama pengguna.

### Ruang Lingkup yang Ditunda (Bukan v1)
- Payment gateway otomatis, akun/login pembeli, penyusunan ulang urutan **scene**, unggah MP3 bebas, multi-bahasa, marketplace template pihak ketiga, notifikasi otomatis saat **gift** dibuka, dan moderasi otomatis.

### Keputusan Produk yang Masih Terbuka (`docs/PRD.md` §11)
- Harga final **paket** (dalam rentang Rp25.000–50.000) dan tarif perpanjangan.
- Sub-nama lini final ("Temu Waktu Gift" adalah nama kerja) dan nama subdomain final.
- Sumber musik bebas royalti beserta verifikasi izin redistribusi file di `public/music/`.
- Tinjauan hukum final untuk halaman Syarat Layanan dan Kebijakan Privasi.
- Pengadaan konten demo fiktif lengkap, ilustrasi/foto orisinal, dan jadwal jam kerja mingguan.
- Verifikasi langsung perangkat iOS Safari (belum diuji di Fase 0).

## Brand Commitments

- **Identitas Payung**: Berada di bawah brand **Temu Waktu**, tetapi landing dan tampilan visual **Temu Waktu Gift** dipisah dari lini *Undangan Digital* agar tidak membingungkan pembeli (hanya nama brand dan footer yang dibagi).
- **Kepribadian Merek**: Hangat, personal, tulus, dan sedikit playful; bukan korporat dan bukan genit berlebihan.
- **Tujuan Emosional**: **Penerima** merasa diingat dan dihargai; **Pembeli** merasa bangga dengan hasil hadiah yang dikirimkannya.
- **Komitmen Bahasa & Nada**: Bahasa Indonesia dengan nada santai tapi sopan, menjaga konsistensi istilah di `CONTEXT.md`.
- **Komitmen Visual yang Mengikat**: Mengikuti 5 preset **tema** di `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dan 3 gaya gerak (`calm`, `playful`, `cinematic`); menghindari tampilan generik buatan AI (gradien ungu generik, kartu bersarang berlebihan, font default tanpa karakter), animasi berlebihan, serta teks kecil ber-kontras rendah.

## Evidence on Hand

- **Dokumen spesifikasi & arsitektur terkonfirmasi**: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TEMPLATES.md`, `CONTEXT.md`, `docs/SKILLS_WORKFLOW.md`.
- **Bukti teknis Fase 0 (`docs/DECISIONS.md` & `docs/handoff/fase-0.md`)**:
  - Fondasi Next.js 16.4.6 `output: 'export'` (`trailingSlash: false`) terpasang di Cloudflare Pages (`temu-waktu-gift-spike.pages.dev`) dengan rewrite `_redirects` dan header `noindex` terverifikasi.
  - `app/layout.tsx` membuktikan bundel lokal `Plus_Jakarta_Sans` via `next/font/google` menghasilkan 4 berkas `.woff2` lokal dengan 0 URL eksternal ke Google Fonts.
  - 5 spike teknis Apps Script + Drive (`cors`, `upload` 521 KB berurutan, `latency` 1,8–3,4 detik, `_redirects`, dan `drive.google.com/thumbnail?id=...&sz=w1600` di WhatsApp in-app browser Android) dan `setupDatabase()` 8 tab Sheets lulus.
- **Aset yang BELUM tersedia di repo (DILARANG mengarang)**:
  - Belum ada logo/wordmark resmi Temu Waktu maupun panduan visual dari lini *Undangan Digital* di dalam repo.
  - Belum ada foto demo orisinal, ilustrasi berlisensi, maupun berkas lagu library di `public/music/`.
  - Belum ada testimoni pembeli, jumlah pengguna, atau angka konversi nyata.
  - Belum ada pengujian langsung di iOS Safari.

## Product Principles

1. **Ringan dan tangguh di HP serta WhatsApp in-app browser**: Prioritaskan ukuran bundel kecil, pemuatan tunggal `getGift`, layar pemuatan pembuka untuk menutupi jeda 2–3,5 detik, dan responsivitas pada Android kelas menengah serta iOS Safari.
2. **Kehangatan personal tanpa friksi akun**: Alur **Pembeli** harus terasa cepat, jelas, dan aman tanpa login, dengan penyimpanan draf melalui **Tautan Kelola** dan **Preview** yang meyakinkan sebelum pembayaran.
3. **Privasi dan keamanan sebagai bawaan**: Lindungi momen pribadi **Penerima** dan **Pembeli** melalui pemisahan konten terkunci di server, gambar OG generik, `noindex`, serta folder bukti pembayaran yang tidak dibagikan.
4. **Satu sumber kebenaran berbasis data**: Definisi **template** dan validasi skema menjadi acuan tunggal untuk form pembeli, mode admin, dan mesin render **scene**, dengan batas `GiftApi` yang bersih agar backend mudah diganti kelak.
5. **Kejujuran operasional biaya nol**: Jangan menyembunyikan batasan Apps Script atau privasi tautan Drive; rancang UX (kompresi foto progresif, jeda pembuka, kebijakan privasi jujur) yang jujur dan andal di dalam batas tersebut.

## Accessibility & Inclusion

- **Kontras Warna**: Minimal WCAG AA (`>= 4,5:1`) untuk seluruh teks terhadap warna latar dan permukaan pada kelima preset **tema** (baik terang maupun gelap seperti `midnight-gold`).
- **Target Sentuh**: Ukuran area sentuh minimal `44×44px` untuk seluruh tombol navigasi **scene**, kontrol audio, kuis, dan langkah form di layar HP.
- **Teks Alternatif Media**: Setiap foto yang diunggah pembeli wajib menggunakan `caption` sebagai atribut `alt` deskriptif (dengan fallback netral non-personal bila caption dikosongkan).
- **Kenyamanan Gerak & Audio**: Wajib menghormati `prefers-reduced-motion` (`app/globals.css` dan kontrol Framer Motion/GSAP), serta menahan pemutaran audio hingga ada interaksi ketukan eksplisit dari penerima.
- **Keterbacaan & Bahasa**: Salinan UI berbahasa Indonesia yang jelas, ramah pembaca awam di HP, dan bebas istilah teknis membingungkan bagi **Pembeli** maupun **Penerima**.
