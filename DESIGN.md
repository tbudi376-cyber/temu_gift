---
name: Temu Waktu Gift
description: Sistem desain personal, ringan, dan mobile-first untuk pengalaman gift digital berbasis tautan di bawah brand Temu Waktu.
---
<!-- SEED: established with the user before implementation; re-run $impeccable document once there's code to capture the actual tokens and components. -->

# Design System: Temu Waktu Gift

## Overview

**Creative North Star: "Surat Pribadi di Genggaman"**

Temu Waktu Gift memperlakukan layar ponsel penerima bukan sebagai aplikasi web yang penuh kotak antarmuka, melainkan sebagai surat dan kenangan pribadi yang dibuka perlahan satu momen pada satu waktu. Setiap **scene** memberi ruang bernapas bagi kalimat, foto, dan interaksi sederhana tanpa kerumitan navigasi atau dekorasi yang mencuri perhatian dari pesan pembeli. Di sisi **Pembeli**, antarmuka pemesanan dan **Tautan Kelola** tetap terang, tenang, dan terstruktur agar pengisian konten dari HP terasa cepat dan meyakinkan, sembari menjaga identitas visual yang terpisah dari lini *Undangan Digital* Temu Waktu.

Sistem ini bersifat lintas-**template** dan lintas-**tema**: satu kerangka token warna, tipografi lokal, dan ritme gerak menopang tiga karakter pengalaman yang berbeda: `birthday-story` yang ceria dengan transisi sinematik antar **scene**, `anniversary` yang romantis dengan alur cerita saat scroll (memuat GSAP secara dinamis hanya pada template ini di Fase 4), dan `greeting-lite` yang ringan, bersih, serta ringkas. Seluruh gaya gerak (`calm`, `playful`, `cinematic`) tunduk pada `prefers-reduced-motion`, audio hanya aktif setelah ketukan pertama penerima, dan layar pembuka dirancang menyatu dengan suasana **tema** untuk menutupi jeda awal API Apps Script (2–3,5 detik).

Penolakan visual yang dikonfirmasi sejak awal: tidak ada gradien ungu generik khas tampilan AI, tidak ada tumpukan kartu bersarang (*card-in-card*) yang memenjarakan konten, tidak ada font sistem mentah tanpa hirarki, tidak ada animasi berlebih yang menguras baterai HP kelas menengah, dan tidak ada teks kecil ber-kontras rendah.

**Key Characteristics:**
- **Mobile-first & WhatsApp-ready**: Dirancang pertama-tama untuk viewport HP (360–430px) di WhatsApp in-app browser Android dan iOS Safari.
- **Satu sistem untuk tiga watak template**: Token semantik yang sama beradaptasi mulus untuk `birthday-story`, `anniversary`, dan `greeting-lite`.
- **Lima preset tema resmi**: Merujuk penuh pada 5 preset di `docs/TEMPLATES.md` §4 tanpa menciptakan palet tandingan.
- **Ringan di jaringan seluler**: Nol permintaan font/aset ke CDN eksternal; animasi berat dimuat dinamis hanya bila template membutuhkannya.
- **Hangat, tulus, sedikit playful**: Personal dan terasa dibuat khusus, tanpa nada korporat yang kaku maupun gaya genit yang berlebihan.

## Colors

Seluruh warna antarmuka gift **wajib** merujuk pada lima preset **tema** resmi di `docs/TEMPLATES.md` §4. Sistem desain ini tidak mengganti atau menambahkan palet baru yang bertabrakan; setiap preset diimplementasikan pada Fase 1 (di `lib/themes.ts` dan variabel CSS) menggunakan enam token semantik berikut:

- **Token semantik per preset**: `--bg` (latar utama layar), `--surface` (permukaan kartu, lembar surat, atau kontrol mengambang), `--text` (teks utama), `--muted` (teks sekunder, petunjuk, caption, atau credit), `--primary` (aksi utama dan penekanan identitas), serta `--accent` (sorotan emosional, konfeti, atau detail interaktif).

### Referensi 5 Preset Resmi (`docs/TEMPLATES.md` §4)

| Preset | Kesan | Gaya Gerak Default | Nilai Token (`--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--accent`) |
|---|---|---|---|
| `rose` | hangat, romantis, lembut | `calm` | `[to be resolved during implementation]` |
| `midnight-gold` | mewah, sinematik, gelap + emas | `cinematic` | `[to be resolved during implementation]` |
| `sage` | tenang, natural | `calm` | `[to be resolved during implementation]` |
| `sunset` | hangat ceria, jingga-merah muda | `playful` | `[to be resolved during implementation]` |
| `ocean` | segar, biru lembut | `playful` | `[to be resolved during implementation]` |

### Primary
- **Primary (`--primary`)** (`[to be resolved during implementation]` per preset): Digunakan untuk tombol aksi utama ("Buka Hadiah", "Lanjut", "Kirim Order"), indikator progres aktif, serta aksen utama di sampul **scene**.

### Secondary
- **Accent (`--accent`)** (`[to be resolved during implementation]` per preset): Digunakan secara hemat untuk penanda emosional seperti sorotan kutipan, partikel/konfeti, atau status terpilih pada kuis.

### Neutral
- **Background (`--bg`)** (`[to be resolved during implementation]` per preset): Kanvas utama layar penuh per **scene** maupun halaman pemesanan.
- **Surface (`--surface`)** (`[to be resolved during implementation]` per preset): Permukaan kartu surat, bingkai polaroid, lembar formulir, dan panel kontrol audio.
- **Text (`--text`)** (`[to be resolved during implementation]` per preset): Seluruh judul dan isi cerita/surat.
- **Muted (`--muted`)** (`[to be resolved during implementation]` per preset): Petunjuk password, tanggal lini masa, caption foto, dan tautan "Laporkan" atau credit kecil di akhir **gift**.

**The Five-Preset Authority Rule.** Semua **template** (`birthday-story`, `anniversary`, `greeting-lite`) wajib bekerja utuh di kelima preset `docs/TEMPLATES.md` §4 tanpa warna yang di-hardcode di dalam komponen **scene**.

**The AA Contrast Floor Rule.** Setiap pasangan `--text` dan `--muted` di atas `--bg` maupun `--surface`, serta teks tombol di atas `--primary`, wajib memenuhi rasio kontras WCAG AA minimal `4,5:1` (berlaku ketat baik pada preset terang maupun preset gelap `midnight-gold`).

## Typography

**Font Sans Modern:** `[to be resolved during implementation]` — *Plus Jakarta Sans* sudah terverifikasi terbundel lokal via `next/font/google` di `app/layout.tsx` pada Fase 0; pasangan final seluruh keluarga huruf ditetapkan di Fase 1.
**Font Serif Elegan:** `[to be resolved during implementation]` (lewat `next/font/google`, bundel lokal).
**Font Script Romantis (Opsional):** `[to be resolved during implementation]` (lewat `next/font/google`, bundel lokal; **hanya** untuk judul pendek atau tanda tangan penutup, opsional).

**Character:** Perpaduan sans-serif modern yang bersih dan ramah dibaca di layar HP untuk formulir serta navigasi, berpasangan dengan serif elegan yang memberi bobot emosional pada judul pembuka dan surat pribadi, ditambah sentuhan script opsional yang dibatasi ketat agar tidak mengorbankan keterbacaan.

### Hierarchy
- **Display** (`[to be resolved during implementation]`): Judul sampul **scene** pembuka (`intro` / `hero` / `cover`) dan penutup (`finale` / `closing`).
- **Headline** (`[to be resolved during implementation]`): Judul bagian kuis, lini masa, atau langkah formulir **order**.
- **Title** (`[to be resolved during implementation]`): Subjudul cerita, nama **Penerima**, dan judul **template** di katalog.
- **Body** (`[to be resolved during implementation]`, ukuran dasar di HP minimal `16px` untuk mencegah *auto-zoom* iOS Safari dan menjaga kenyamanan baca surat dengan panjang baris nyaman `≤ 65ch`): Paragraf surat, cerita lini masa, deskripsi katalog, serta isian formulir.
- **Label** (`[to be resolved during implementation]`): Petunjuk kuis, penanda tanggal, caption foto, status **order**, dan tombol "Laporkan".

**The Local Font Only Rule.** Seluruh huruf wajib dimuat lewat `next/font/google` agar terbundel sebagai berkas lokal saat `output: 'export'` dan menghasilkan nol permintaan ke CDN eksternal (`fonts.googleapis.com` / `fonts.gstatic.com`).

**The Three-Pairing Ceiling Rule.** Sistem maksimal menggunakan 3 keluarga huruf (1 sans modern, 1 serif elegan, 1 script romantis opsional) untuk menjaga ukuran bundel halaman tetap ringan di koneksi seluler.

**The Script Restraint Rule.** Huruf script tidak boleh dipakai untuk isi surat panjang, opsi kuis, label formulir, pesan error, atau teks di bawah `20px`.

## Layout

Tata letak mengikuti pendekatan *mobile-first* dengan kolom tunggal terpusat yang nyaman dioperasikan satu tangan di layar HP (lebar 360px–430px) maupun tetap proporsional saat dibuka di desktop. Pada `/g/[slug]` dan `/demo/[templateId]`, setiap **scene** menempati panggung utama yang menghormati tinggi viewport seluler dinamis (`100dvh`) dan *safe area* agar tombol lanjut tidak terpotong bilah bawah WhatsApp in-app browser maupun iOS Safari.

Untuk menutupi jeda *cold start* API Apps Script (1,8–3,5 detik), rute `/g` langsung menampilkan layar pembuka/pemuatan bertema begitu dokumen statis dimuat, sebelum bertransisi ke layar `unlock` atau **scene** pertama setelah satu panggilan `getGift` selesai. Pada alur **Pembeli** (`/pesan/[templateId]`, `/kelola/[kode]`), formulir dibagi per langkah dengan ritme jarak yang lega dan tombol aksi utama konsisten di area jangkauan ibu jari, dengan ukuran target sentuh minimal `44×44px` di seluruh kontrol interaktif. Skala spasi dan ukuran kontainer eksak `[to be resolved during implementation]`.

## Elevation & Depth

Sistem ini mengutamakan **pelapisan tonal (*tonal layering*)** antara kanvas `--bg` dan permukaan `--surface` sebagai pembentuk hierarki utama, sehingga halaman tetap terasa ringan, seperti kertas surat di atas meja, bukan tumpukan kartu SaaS yang berat.

Secara bawaan permukaan bersifat datar (*flat-by-default*) dengan pemisahan kontras warna atau garis tipis halus. Bayangan lembut (*soft ambient shadow*) dicadangkan hanya untuk elemen yang secara metaforis memang terangkat di atas kertas—seperti bingkai foto polaroid pada `finale`, tombol kontrol musik mengambang, atau dialog konfirmasi—dengan perlakuan garis tepi halus sebagai pengganti pada preset gelap `midnight-gold` di mana bayangan gelap tidak terlihat. Token bayangan eksak `[to be resolved during implementation]`.

## Shapes

Bahasa bentuk Temu Waktu Gift menggabungkan sudut lembut yang hangat dan bersahabat untuk wadah formulir, tombol, dan kartu pesan, tanpa sudut tajam yang kaku maupun kelengkungan berlebihan yang membuat kartu bersarang terlihat seperti gelembung aplikasi pesan. Bingkai foto menjaga rasio proporsional dengan `object-cover` yang rapi dan selalu menampilkan teks `alt` yang bersumber dari caption pembeli, sementara lencana penanda seperti banner **Preview** ber-watermark tetap tegas terbaca tanpa merusak keutuhan tata letak **scene**. Token radius eksak `[to be resolved during implementation]`.

## Do's and Don'ts

### Do:
- **Do** rujuk dan implementasikan hanya kelima preset **tema** di `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dengan 6 token CSS semantik untuk semua **template**.
- **Do** muat seluruh huruf lewat `next/font/google` (maksimal 3 keluarga huruf) agar 100% terbundel lokal tanpa CDN.
- **Do** jaga kontras seluruh teks dan kontrol minimal `4,5:1` (WCAG AA) serta ukuran target sentuh minimal `44×44px`.
- **Do** tampilkan layar pembuka/pemuatan segera di `/g` untuk menutupi jeda API 2–3,5 detik dan muat seluruh data **gift** dalam satu panggilan `getGift`.
- **Do** hormati `prefers-reduced-motion` pada seluruh transisi Framer Motion maupun GSAP, dan jalankan audio hanya setelah ketukan pertama pengguna.
- **Do** gunakan istilah Bahasa Indonesia yang konsisten dengan `CONTEXT.md` (mis. **Pembeli**, **Penerima**, **Gift**, **Scene**, **Tema**, **Kode Order**, **Tautan Kelola**) dengan nada santai tapi sopan.

### Don't:
- **Don't** membuat palet warna baru yang menggantikan atau bertabrakan dengan 5 preset `docs/TEMPLATES.md` §4, dan **don't** memakai gradien ungu generik khas antarmuka AI.
- **Don't** menumpuk kartu di dalam kartu (*nested cards*) untuk membingkai teks pendek atau langkah formulir.
- **Don't** memuat GSAP di luar template `anniversary` atau memuat script/CSS/font dari CDN eksternal.
- **Don't** memakai huruf script untuk paragraf surat panjang, label kecil, atau elemen formulir.
- **Don't** menampilkan nama, foto, surat, atau lagu pribadi nyata di `/demo/[templateId]` maupun contoh desain; seluruh konten demo harus fiktif.
