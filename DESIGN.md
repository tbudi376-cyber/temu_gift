---
name: Temu Waktu Gift
description: Sistem desain personal, ringan, dan mobile-first untuk pengalaman gift digital berbasis tautan di bawah brand Temu Waktu.
colors:
  rose-bg: "#FDF7F5"
  rose-surface: "#FFFFFF"
  rose-text: "#331D22"
  rose-muted: "#6E4B53"
  rose-primary: "#A63A50"
  rose-on-primary: "#FFFFFF"
  rose-accent: "#C96A5B"
  rose-border: "#EEDBD6"
  midnight-gold-bg: "#12131A"
  midnight-gold-surface: "#1B1D27"
  midnight-gold-text: "#F6EFE2"
  midnight-gold-muted: "#B9B2A3"
  midnight-gold-primary: "#D9A84E"
  midnight-gold-on-primary: "#14120D"
  midnight-gold-accent: "#E7C47A"
  midnight-gold-border: "#2F3242"
  sage-bg: "#F4F7F2"
  sage-surface: "#FFFFFF"
  sage-text: "#1F2E24"
  sage-muted: "#4B6152"
  sage-primary: "#356348"
  sage-on-primary: "#FFFFFF"
  sage-accent: "#7B9E6B"
  sage-border: "#D9E3D6"
  sunset-bg: "#FFF7F0"
  sunset-surface: "#FFFFFF"
  sunset-text: "#362018"
  sunset-muted: "#754C3F"
  sunset-primary: "#B8472A"
  sunset-on-primary: "#FFFFFF"
  sunset-accent: "#D97B48"
  sunset-border: "#F2DDD0"
  ocean-bg: "#F3F8FB"
  ocean-surface: "#FFFFFF"
  ocean-text: "#152B3B"
  ocean-muted: "#436178"
  ocean-primary: "#1E5F8A"
  ocean-on-primary: "#FFFFFF"
  ocean-accent: "#3B8EA5"
  ocean-border: "#D3E3EE"
typography:
  display:
    fontFamily: "var(--font-serif), Playfair Display, Georgia, serif"
    fontSize: "clamp(1.75rem, 5vw, 2.25rem)"
    fontWeight: 600
    lineHeight: 1.25
  headline:
    fontFamily: "var(--font-serif), Playfair Display, Georgia, serif"
    fontSize: "clamp(1.375rem, 4vw, 1.875rem)"
    fontWeight: 600
    lineHeight: 1.35
  title:
    fontFamily: "var(--font-sans), Plus Jakarta Sans, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "var(--font-sans), Plus Jakarta Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  script:
    fontFamily: "var(--font-script), Caveat, cursive"
    fontSize: "clamp(1.25rem, 3vw, 1.75rem)"
    fontWeight: 400
    lineHeight: 1.35
  label:
    fontFamily: "var(--font-sans), Plus Jakarta Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "0.25rem"
  md: "0.75rem"
  lg: "1rem"
  full: "9999px"
spacing:
  xs: "0.375rem"
  sm: "0.75rem"
  md: "1.25rem"
  lg: "1.75rem"
  xl: "2.25rem"
  stage-bottom: "7rem"
components:
  button-primary:
    backgroundColor: "{colors.rose-primary}"
    textColor: "{colors.rose-on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 28px"
    height: "48px"
  input-unlock:
    backgroundColor: "{colors.rose-bg}"
    textColor: "{colors.rose-text}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "12px 48px 12px 16px"
    height: "48px"
  card-letter:
    backgroundColor: "{colors.rose-surface}"
    textColor: "{colors.rose-text}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "28px 24px"
  pill-floating:
    backgroundColor: "{colors.rose-surface}"
    textColor: "{colors.rose-text}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
    height: "44px"
---

# Design System: Temu Waktu Gift

## Overview

**Creative North Star: "Surat Pribadi di Genggaman"**

Temu Waktu Gift memperlakukan layar ponsel penerima bukan sebagai aplikasi web yang penuh kotak antarmuka, melainkan sebagai surat dan kenangan pribadi yang dibuka perlahan satu momen pada satu waktu. Setiap **scene** memberi ruang bernapas bagi kalimat, foto, dan interaksi sederhana tanpa kerumitan navigasi atau dekorasi yang mencuri perhatian dari pesan pembeli. Di sisi **Pembeli**, antarmuka pemesanan dan **Tautan Kelola** tetap terang, tenang, dan terstruktur agar pengisian konten dari HP terasa cepat dan meyakinkan, sembari menjaga identitas visual yang terpisah dari lini *Undangan Digital* Temu Waktu.

Sistem ini bersifat lintas-**template** dan lintas-**tema**: satu kerangka token warna (`lib/themes.ts`), tipografi lokal (`app/layout.tsx`), primitif bersama (`components/gift/GiftPrimitives.tsx`), dan ritme gerak menopang tiga karakter pengalaman:
- `birthday-story` (`presentation: "steps"`): rangkaian sapaan pembuka, kuis ringan penuh kenangan, surat pribadi, dan bingkai polaroid penutup.
- `anniversary` (`presentation: "scroll"`): cerita perjalanan hubungan bergaya gulir dengan layar muat & pancingan awal (`LoadingHookStage`), linimasa momen, galeri foto ber-lightbox, surat bertahap, pertanyaan interaktif ber-arena penghindar, dan penutup.
- `greeting-lite` (`presentation: "steps"`): ucapan ringkas berbasis jenis momen (`occasion`) yang hemat elemen visual, cepat dibuka, dan dibatasi maksimal 4 foto.

Seluruh gaya gerak (`calm`, `playful`, `cinematic`) tunduk pada `prefers-reduced-motion`, audio hanya aktif setelah ketukan pertama penerima, dan layar pembuka di `/g` dirancang menyatu dengan suasana **tema** untuk menutupi jeda awal API Apps Script (`1,8–3,5` detik).

Penolakan visual yang dikonfirmasi: tidak ada gradien ungu generik khas tampilan AI, tidak ada tumpukan kartu bersarang (*card-in-card*) yang memenjarakan konten, tidak ada font sistem mentah tanpa hirarki, tidak ada animasi berlebih yang menguras baterai HP kelas menengah, dan tidak ada teks kecil ber-kontras rendah.

**Key Characteristics:**
- **Mobile-first & WhatsApp-ready**: Dirancang pertama-tama untuk viewport HP (`360–430px`) di WhatsApp in-app browser Android dan iOS Safari.
- **Satu sistem untuk tiga watak template**: Token semantik CSS (`--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--on-primary`, `--accent`, `--border`) diinjeksikan oleh `ThemeProvider`.
- **Lima preset tema resmi**: Merujuk penuh pada 5 preset di `docs/TEMPLATES.md` §4 tanpa menciptakan palet tandingan.
- **Ringan di jaringan seluler**: Nol permintaan font/aset ke CDN eksternal; GSAP tidak dimuat di `birthday-story` maupun `greeting-lite`.
- **Hangat, tulus, sedikit playful**: Personal dan terasa dibuat khusus, tanpa nada korporat yang kaku maupun gaya genit yang berlebihan.

## Colors

Seluruh warna antarmuka gift **wajib** merujuk pada lima preset **tema** resmi di `docs/TEMPLATES.md` §4 yang dibekukan di `lib/themes.ts` dengan enam token semantik inti (`--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--accent`) ditambah dua token pendukung aksesibilitas (`--on-primary`, `--border`):

### Referensi 5 Preset Resmi (`lib/themes.ts` & `docs/TEMPLATES.md` §4)

| Preset | Kesan | Gerak Default | `--bg` | `--surface` | `--text` | `--muted` | `--primary` | `--on-primary` | `--accent` | `--border` |
|---|---|---|---|---|---|---|---|---|---|---|
| `rose` | hangat, romantis, lembut | `calm` | `#FDF7F5` | `#FFFFFF` | `#331D22` | `#6E4B53` | `#A63A50` | `#FFFFFF` | `#C96A5B` | `#EEDBD6` |
| `midnight-gold` | mewah, sinematik, gelap + emas | `cinematic` | `#12131A` | `#1B1D27` | `#F6EFE2` | `#B9B2A3` | `#D9A84E` | `#14120D` | `#E7C47A` | `#2F3242` |
| `sage` | tenang, natural | `calm` | `#F4F7F2` | `#FFFFFF` | `#1F2E24` | `#4B6152` | `#356348` | `#FFFFFF` | `#7B9E6B` | `#D9E3D6` |
| `sunset` | hangat ceria, jingga-merah muda | `playful` | `#FFF7F0` | `#FFFFFF` | `#362018` | `#754C3F` | `#B8472A` | `#FFFFFF` | `#D97B48` | `#F2DDD0` |
| `ocean` | segar, biru lembut | `playful` | `#F3F8FB` | `#FFFFFF` | `#152B3B` | `#436178` | `#1E5F8A` | `#FFFFFF` | `#3B8EA5` | `#D3E3EE` |

### Primary
- **Primary (`--primary`)** dan **On-Primary (`--on-primary`)**: Dipakai untuk tombol aksi utama (`"Buka Hadiah"`, `"Lanjut"`, `"Pertanyaan Berikutnya"`), indikator progres aktif di `SceneRunner`, tombol musik aktif, serta tanda tangan surat.

### Secondary
- **Accent (`--accent`)**: Dipakai secara hemat untuk partikel konfeti di `FinaleScene` (bersama `--primary`) serta sorotan hangat pada umpan balik kuis.

### Neutral
- **Background (`--bg`)**: Kanvas utama layar penuh per **scene** di dalam `ThemeProvider` (bersama `color-scheme` sesuai terang/gelap preset).
- **Surface (`--surface`)**: Permukaan kertas surat (`LetterScene`), amplop sandi (`UnlockScene`), bingkai foto polaroid (`FinaleScene`), opsi kuis (`QuizScene`), dan pil kontrol mengambang (`MusicPlayer`, `DemoPlayerClient`).
- **Text (`--text`)**: Seluruh judul, pertanyaan, dan isi cerita/surat.
- **Muted (`--muted`)**: Petunjuk password, label subjudul, credit `"Dibuat dengan Temu Waktu"`, serta garis tepi kontrol interaktif dengan opasitas `70%` (`border-[var(--muted)]/70`) untuk memenuhi kontras non-teks WCAG 1.4.11 `>= 3:1` (terukur `3,17–4,87:1` pada input sandi di kelima preset).
- **Border (`--border`)**: Garis tepi tonal halus pemisah permukaan kartu surat, garis header surat, dan panel pada preset terang (`midnight-gold` memakai `border-[var(--muted)]/45` pada kontrol mengambang agar tetap terpisah tegas).

**The Five-Preset Authority Rule.** Semua **template** (`birthday-story`, `anniversary`, `greeting-lite`) wajib bekerja utuh di kelima preset `docs/TEMPLATES.md` §4 tanpa warna yang di-hardcode di dalam komponen **scene**.

**The AA Contrast Floor Rule.** Setiap pasangan `--text` dan `--muted` di atas `--bg` maupun `--surface`, `--on-primary` di atas `--primary`, serta `--primary` di atas `--bg`/`--surface`, wajib memenuhi rasio kontras WCAG AA minimal `4,5:1` (teruji otomatis di `tests/themes.test.ts` mulai dari minimum `4,99:1` hingga `16,20:1`), sementara batas input/kontrol non-teks memenuhi minimal `3,0:1` (WCAG 1.4.11).

## Typography

**Font Sans Modern:** `Plus Jakarta Sans` (`--font-sans`, via `next/font/google`, bundel `.woff2` lokal).
**Font Serif Elegan:** `Playfair Display` (`--font-serif`, via `next/font/google`, bundel `.woff2` lokal).
**Font Script Romantis:** `Caveat` (`--font-script`, via `next/font/google`, bundel `.woff2` lokal; dibatasi ketat untuk tanda tangan surat dan caption polaroid).
**Font Playful Tactile:** `Fredoka` (`--font-playful`, bobot `500/600/700`, via `next/font/google`, bundel `.woff2` lokal; dipakai khusus untuk heading, label kuis, tombol *chunky*, dan tiket perayaan pada `birthday-story`).

**Character:** Perpaduan sans-serif geometris yang bersih dan nyaman dibaca di layar HP (`>= 16px` untuk mencegah *auto-zoom* iOS Safari), dipadukan dengan serif editorial yang memberi bobot emosional pada judul pembuka, kalimat sapaan, dan penutup, serta sentuhan script tulisan tangan khusus tanda tangan dan caption polaroid.

### Hierarchy
- **Display (`font-serif`, `600`, `clamp(1.75rem, 5vw, 2.25rem)`, line-height `1.25`)**: Judul penutup `FinaleScene` (`text-[1.75rem] sm:text-4xl`) dan judul halaman pengantar.
- **Headline (`font-serif`, `600`, `clamp(1.375rem, 4vw, 1.875rem)`, line-height `1.35`)**: Baris sapaan utama `IntroScene`, judul `UnlockScene` (`1.5rem`), dan pertanyaan kuis di `QuizScene` (`1.375rem–1.5rem`).
- **Title (`font-sans`, `600`, `1.125rem`, line-height `1.4`)**: Subjudul surat, opsi penting, dan nama template.
- **Body (`font-sans`, `400`, `1rem` / `16px`–`1.0625rem` / `17px`, line-height `1.625`)**: Paragraf `LetterScene` (`max-w-[65ch]`), opsi kuis, input password (`16px` minimum di HP), serta deskripsi status.
- **Script (`font-script`, `400`, `1.25rem` / `20px`–`1.75rem` / `28px`, line-height `1.35`)**: Khusus tanda tangan `LetterScene` (`24px–28px`) dan caption polaroid `FinaleScene` (`20px–24px`).
- **Label (`font-sans`, `500`, `0.75rem`–`0.875rem`, line-height `1.4`)**: Petunjuk password, penghitung pertanyaan kuis (`Pertanyaan 1 dari 3`), status musik, dan credit `"Dibuat dengan Temu Waktu"`.

**The Local Font Only Rule.** Seluruh huruf wajib dimuat lewat `next/font/google` agar terbundel sebagai berkas `.woff2` lokal saat `output: 'export'` dan menghasilkan nol permintaan ke CDN eksternal (`fonts.googleapis.com` / `fonts.gstatic.com`).

**The Four-Pairing Ceiling Rule.** Sistem menggunakan tepat 4 keluarga huruf (`Plus Jakarta Sans`, `Playfair Display`, `Caveat`, `Fredoka`) untuk menjaga ukuran bundel halaman tetap ringan di koneksi seluler sekaligus memberi suara playful khusus bagi `birthday-story`.

**The Script Restraint Rule.** Huruf script (`Caveat`) tidak boleh dipakai untuk isi surat panjang, opsi kuis, label formulir, pesan error, atau teks di bawah `20px` (`text-xl`).

## Layout

Tata letak menggunakan kolom tunggal terpusat yang nyaman dioperasikan satu tangan pada lebar HP `360px–430px` (`max-w-xl` / `576px` untuk panggung `SceneRunner` dan bagian scroll `anniversary`, `max-w-[65ch]` untuk lebar baca surat pada `LetterScene`, `LetterSection`, dan `MessageScene`, `max-w-md` / `448px` untuk kartu `UnlockScene`, `CoverScene`, dan penutup `ClosingScene`, serta `max-w-lg` / `512px` untuk `FinaleScene`). Kontainer luar `SceneRunner` menerapkan `min-h-[100dvh]` dengan bantalan *safe area* (`pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`), header indikator progres atas (`px-5 pt-4 pb-2` pada mode `steps`, atau bilah progres gulir sticky `h-1` pada mode `scroll`), dan `<main>` dengan `px-5 pt-6 pb-28` (`112px` ruang bawah pada mode `steps`, serta `pb-28` pada `LoadingHookStage`, `UnlockScene`, dan `ClosingSection` mode `scroll`) agar tombol utama maupun credit footer tidak pernah tertutup kontrol mengambang (`MusicPlayer` di kanan bawah, tombol `"Laporkan"` di `/g`, atau panel `"Atur Demo"` di kiri bawah).

Untuk menutupi jeda *cold start* API Apps Script (`1,8–3,5` detik), `/g` langsung menampilkan `GiftLoadingScreen` bertema sebelum masuk ke `UnlockScene` atau `SceneRunner` dari satu panggilan tunggal `getGift`. Seluruh kontrol interaktif memiliki area sentuh minimal `44×44px` (`44px` untuk pil musik, tombol tutup lightbox, pratinjau musik, & tombol tampil/sembunyi sandi; `48px` untuk tombol CTA utama `GiftPrimaryButton`, tombol sekunder `GiftSecondaryButton`, input sandi, opsi kuis, dan thumbnail pemilih foto polaroid).

### Ritme Scroll Storytelling (`anniversary`)
1. **Gerbang Muat & Pancingan (`LoadingHookStage`)**: layar muat singkat (`~900ms` dengan tombol lewati `Lanjut`) beralih ke tahap `hook` berisi sapaan personal dan CTA `Mulai Cerita` (`min-h-[100dvh]`, `pb-28`) sebagai ketukan pertama penerima.
2. **Bilah Progres Sticky & Bagian Berurutan (`AnniversaryScrollExperience`)**: bilah progres `h-1` menempel di atas viewport (`0–100%`), memandu pembaca melewati `HeroSection` (`pt-14 pb-12 sm:pt-20 sm:pb-16`) → `TimelineSection` (`py-10`) → `GallerySection` (`py-10`, opsional) → `LetterSection` (`py-10`, opsional) → `InteractiveSection` (`py-10`, opsional) → `ClosingSection` (`pt-10 pb-28`).
3. **Isolasi Bundel GSAP (`AnniversaryScrollLoader`)**: `gsap` dan `gsap/ScrollTrigger` dimuat dinamis hanya di klien (`ssr: false`) untuk `anniversary` dan dibersihkan sinkron lewat `gsap.context().revert()`. Template `birthday-story` dan `greeting-lite` tidak memuat GSAP.

## Elevation & Depth

Sistem ini mengutamakan **pelapisan tonal (*tonal layering*)** antara kanvas `--bg` dan permukaan `--surface` yang dipisahkan garis tepi tonal `1px` (`--border`), sehingga halaman terasa ringan seperti kertas surat di atas meja, bukan tumpukan kartu SaaS yang berat.

- **Flat-by-default (permukaan konten):** `GiftPaperCard` dengan `elevation="flat"` untuk `LetterScene`, `LetterSection`, `MessageScene`, `InteractiveSection`, dan `QuizScene` (`border border-[var(--border)] bg-[var(--surface)]`).
- **Ambient Lifted Polaroid & Floating Controls:**
  - `elevation="subtle"` (`shadow-sm` pada preset terang; tanpa shadow pada `midnight-gold`) untuk kartu `UnlockScene`, kartu momen `TimelineSection`, dan kartu foto `GallerySection`.
  - `elevation="lifted"` (`shadow-md` pada preset terang; `ring-1 ring-[var(--border)]` pada `midnight-gold`) untuk bingkai foto polaroid `FinaleScene`, dialog lightbox `GallerySection`, dan pil mengambang `MusicPlayer` (`border-[var(--muted)]/45 shadow-lg shadow-black/40` pada `midnight-gold`).
  - `shadow-xl` untuk panel `EmbedMusicPlayer`, `ReportDialog`, dan drawer pengaturan demo.

**The Motion Cadence Rule.** Tiga preset gaya gerak (`MOTION_CONFIGS` di `lib/themes.ts`) mengatur ritme transisi Framer Motion pada `SceneRunner`, `IntroScene`, `LetterScene`, `UnlockScene`, `FinaleScene`, dan `greeting-lite`:
- `calm`: durasi `0.7s`, stagger `0.14s`, kurva `[0.22, 1, 0.36, 1]`
- `playful`: durasi `0.5s`, stagger `0.08s`, kurva `[0.34, 1.56, 0.64, 1]`
- `cinematic`: durasi `0.95s`, stagger `0.18s`, kurva `[0.16, 1, 0.3, 1]`

Untuk animasi scroll `anniversary` (`templates/anniversary/scroll-motion.ts`), GSAP + ScrollTrigger (`once: true`, `clearProps: "transform,opacity"`) menggunakan `MOTION_PRESETS` selaras:
- `calm`: durasi `0.75s`, `ease: "power2.out"`, pergeseran `y: 18px`
- `playful`: durasi `0.55s`, `ease: "back.out(1.25)"`, pergeseran `y: 22px`
- `cinematic`: durasi `1.0s`, `ease: "power3.out"`, pergeseran `y: 26px`

Efek ketik bertahap pada `LetterSection` (`anniversary`) dan `MessageScene` (`greeting-lite`) memulai teks dari karakter pertama (`typedLength = 1`) ketika pesan tidak kosong agar tidak terjadi kedipan placeholder sebelum tick pertama, menyediakan tombol skip `>= 44px`, serta mengikuti ritme `calm` (`3` kar / `28ms`), `playful` (`4` kar / `22ms`), dan `cinematic` (`2` kar / `34ms`). Saat `prefers-reduced-motion: reduce` aktif, Framer Motion beralih ke `duration: 0.01s`, GSAP tidak diinisialisasi, efek ketik langsung tampil utuh, dan `canvas-confetti` dinonaktifkan sepenuhnya.

## Shapes

- **Kartu surat, panel demo, & bingkai polaroid (`1rem` / `16px`, `rounded-2xl`):** Sudut lembut hangat untuk `LetterScene`, `UnlockScene`, panel embed musik, dan bingkai luar polaroid `FinaleScene`.
- **Tombol aksi, input sandi, opsi kuis, & foto di dalam polaroid (`0.75rem` / `12px`, `rounded-xl`):** Radius seragam yang ramah disentuh pada kontrol berdimensi tinggi `>= 48px`.
- **Thumbnail pemilih foto & ikon kecil (`0.5rem` / `8px`, `rounded-lg`):** Dipakai pada baris pemilih thumbnail `48×48px` di `FinaleScene`.
- **Pil mengambang & garis progres (`9999px`, `rounded-full`):** Dipakai untuk pil kontrol `MusicPlayer`, tombol `"Atur Demo"`, dan segmen indikator progres `4px` (`h-1`) di `SceneRunner`.
- **Foto media:** Rasio `4:3` (`aspect-[4/3]`) dengan `object-cover` dan atribut `alt` yang bersumber dari caption pembeli (atau fallback netral `"Foto kenangan ulang tahun"`).

## Components

### Primitif Gift Bersama (`components/gift/GiftPrimitives.tsx`)
Seluruh 3 template dan layar `UnlockScene` memakai lima primitif terstandar agar konsistensi bentuk, kontras di preset gelap `midnight-gold`, dan ukuran target sentuh terjaga:
- **`GiftPrimaryButton`**: `rounded-xl` (`12px`), `min-h-[48px]`, `px-6 py-3`, teks rata tengah `text-base font-medium`, latar `--primary`, teks `--on-primary`, `hover:opacity-95`, fokus `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]`, `disabled:opacity-60`.
- **`GiftSecondaryButton`**: `rounded-xl`, `min-h-[48px]`, `px-5 py-3`, latar `--surface`, teks `--text`, garis tepi adaptif (`border-[var(--muted)]/45` pada `midnight-gold`, `border-[var(--border)]` pada preset terang), `hover:border-[var(--primary)]`.
- **`GiftPaperCard`**: wadah tunggal `rounded-2xl` (`16px`) berdasar `border-[var(--border)] bg-[var(--surface)] text-[var(--text)]` dengan opsi `elevation` (`flat` | `subtle` | `lifted`) dan `padding` (`none` | `md` | `lg`) yang otomatis menukar bayangan menjadi `ring-1` pada mode gelap.
- **`GiftMediaFrame`**: bingkai foto `aspect-[4/3] rounded-xl border-[var(--border)] bg-[var(--bg)]` dengan `object-cover` dan fallback ramah saat URL kosong atau gagal dimuat. Pada keadaan fallback, atribut `role="img" aria-label={safeAlt}` dipasang khusus pada pembungkus ikon agar paragraf teks fallback tetap terbaca oleh pembaca layar.
- **`GiftBrandFooter`**: penutup seragam di bagian akhir tiap template berisi tombol opsional `GiftSecondaryButton` (`"Putar ulang cerita"`) dan credit `"Dibuat dengan Temu Waktu"` (`text-xs text-[var(--muted)]`).

### Quiz Option Buttons (`QuizScene` — `birthday-story`)
- **Shape:** `rounded-xl` (`12px`), `min-h-[48px]`, `px-4 py-3`, teks rata kiri `16px` (`text-base`).
- **States:** Default `border-[var(--border)] bg-[var(--surface)]`; pilihan benar saat terjawab memakai `--primary` + `--on-primary`; pilihan keliru memakai `border-[var(--muted)] bg-[var(--bg)]` agar penekanan visual tidak terbalik. Memakai `aria-disabled` (bukan `disabled`) agar fokus keyboard tidak hilang ke `document.body`.

### Password Unlock Input (`UnlockScene`)
- **Shape:** `rounded-xl` (`12px`), `min-h-[48px]`, lebar penuh, ikon amplop + gembok tersegel di atas heading di dalam `GiftPaperCard elevation="subtle"`.
- **Border & Contrast:** Latar `--bg` di atas permukaan `--surface` dengan `border-[var(--muted)]/70` (`>= 3,17:1` di semua preset; berubah menjadi `border-[var(--primary)]` saat error) dan tombol tampil/sembunyi sandi `44×44px`.

### Letter Paper Surface (`LetterScene`, `LetterSection`, & `MessageScene`)
- **Shape & Measure:** Satu `GiftPaperCard` tunggal `max-w-[65ch]`, `padding="lg"` (`px-6 py-7 sm:px-9 sm:py-9`), garis header surat `border-b border-[var(--border)]`, paragraf pembuka `font-serif text-lg sm:text-[19px]`, paragraf isi `text-base sm:text-[17px]` tanpa kartu bersarang. Tanda tangan `font-script` (`>= 24px`) ditampilkan pada akhir surat di `LetterScene` / `LetterSection`, sementara `greeting-lite` menempatkan tanda tangan `font-script` pada `ClosingScene`.

### Polaroid Frame & Thumbnail Switcher (`FinaleScene` — `birthday-story`)
- **Shape:** Bingkai `rounded-2xl`, `GiftMediaFrame` di dalam, caption `font-script` (`>= 20px`) di bawah foto, pemilih thumbnail `48×48px` (`rounded-lg`) bila foto `> 1`, serta `GiftBrandFooter`.

### Timeline Rail, Galeri Lightbox, & Arena Tombol Penghindar (`anniversary`)
- **Timeline Rail (`TimelineSection`):** Daftar terurut dengan rel vertikal `border-l-2 border-[var(--border)] pl-6 sm:pl-8`, penanda lingkaran `14×14px` berpusat di rel (`-left-[32px] sm:-left-[40px]`, `border-2 border-[var(--bg)] bg-[var(--primary)]`), serta kartu `GiftPaperCard elevation="subtle"` per momen (tanggal opsional, judul `font-serif text-xl`, teks `text-base`, dan `GiftMediaFrame` opsional).
- **Galeri & Lightbox (`GallerySection`):** Grid 1–2 kolom kartu foto `GiftMediaFrame` yang membuka dialog modal `role="dialog" aria-modal="true"` dengan trap fokus `Tab`/`Shift+Tab`, navigasi `Escape` / `ArrowLeft` / `ArrowRight`, tombol tutup & navigasi `>= 44×44px` ber-border adaptif `midnight-gold`, serta pemulihan fokus ke tombol foto pemanggil saat ditutup.
- **Arena Tombol Penghindar (`InteractiveSection`):**
  - Tombol **Ya** (`GiftPrimaryButton`) selalu stabil di atas arena dengan lebar penuh di HP (`sm:min-w-[200px]`).
  - Tombol **Tidak** (`GiftSecondaryButton`, `w-max max-w-full`) bergerak di dalam arena `min-h-[112px]` melalui 5 slot koordinat sudut aman (`SAFE_ARENA_SLOTS`) agar tidak pernah keluar kartu atau menutupi tombol Ya pada layar `360px`.
  - Hover mouse (`onPointerEnter` khusus `pointerType === "mouse"`) atau ketukan/aktivasi keyboard (`onClick`, hingga `5` kali) memicu perpindahan dan mengumumkan pesan ramah lewat `role="status" aria-live="polite"`; pada ketukan ke-6 tombol menetap tenang dan tetap dapat diklik. Saat `prefers-reduced-motion` aktif, posisi tombol tidak berpindah dan hanya pesan status yang diperbarui.
  - Memilih **Ya** menampilkan blok respons (`#anniversary-pre-closing`) berisi ikon hati, teks `afterYes`, dan konfeti ringan (kecuali saat `prefers-reduced-motion` aktif).

### Minimalisme Berbasis Momen (`greeting-lite`)
- **Prinsip Ringkas (`distill`):** 4 **scene** berurutan (`CoverScene` → `MessageScene` → `PhotosScene` opsional maks `4` foto → `ClosingScene`), tanpa GSAP, tanpa kuis, dan tanpa lightbox tambahan.
- **Aturan Efek per Momen (`OCCASION_META`):** Nuansa penutup dan animasi mengikuti `occasion`. Momen bernada tulus atau apresiasi seperti `maaf`, `terima_kasih`, dan `custom` berjalan dengan **nol konfeti** (`allowConfetti: false`) dan transisi masuk hanya pudar lembut tanpa pantulan vertikal; momen perayaan (`ulang_tahun`, `anniversary`, `selamat`, `semangat`) memicu konfeti ringan bertoken `--primary` dan `--accent` (kecuali saat `prefers-reduced-motion` aktif).

### Floating Music Control (`MusicPlayer`)
- **Shape & Behavior:** Pil `rounded-full` (`min-h-[44px]`), melayang di kanan bawah (`right-4 bottom-[max(1rem,env(safe-area-inset-bottom))]`), mendukung `none`, `library` (`<audio preload="none">`), dan `embed` tervalidasi (`<iframe>` hanya dipasang setelah ketukan pengguna, panel dapat ditutup lewat tombol `×` atau `Escape`).

### Kontrol Pratinjau Pustaka Musik Pembeli (`MusicPicker`)
- **3 Mode Terpadu:** Pemilih radio/tombol berstatus `aria-pressed` untuk `Tanpa Musik`, `Lagu Pilihan`, dan `Tautan Spotify / YouTube` (`min-h-[44px]`).
- **Daftar Lagu & Pratinjau (`<audio preload="none">`):** Tiap baris lagu memisahkan tombol pilih lagu (ikon centang + judul + artis + badge mood + durasi `font-mono`) dari tombol pratinjau `Putar` / `Hentikan` (`min-h-[44px]`, `aria-pressed`), menampilkan lencana `Sedang diputar` hanya pada lagu aktif, otomatis menghentikan audio saat berpindah mode atau unmount, menampilkan galat pemutaran secara aksesibel (`role="alert"`), dan menyediakan dua tombol pengalihan cepat (`Pakai Tautan Spotify / YouTube` atau `Pilih Tanpa Musik`) apabila daftar lagu kosong.

### Primitif Taktil & Atmosfer Baru (Fase 6)
Seluruh primitif Fase 6 tetap merujuk penuh pada 5 preset resmi `docs/TEMPLATES.md` §4 (`--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--on-primary`, `--accent`, `--border`) dan menghormati `prefers-reduced-motion`:
- **`SoundTogglePill`** (`components/gift/SoundTogglePill.tsx`): tombol mute/unmute SFX Web Audio (`lib/sfx.ts`, kunci `temu_gift_sfx_v1`) berukuran minimal `44×44px` dengan mode `inline` di header `SceneRunner` dan `floating` di pojok kanan atas `anniversary` (0 tabrakan dengan `MusicPlayer` kanan bawah maupun `"Atur Demo"` / `"Laporkan"` kiri bawah di `360px`).
- **`WaxSealEnvelope`** (`components/gift/WaxSealEnvelope.tsx`): amplop kertas lipat 3D bersegel interaktif dalam 3 varian (`playful`, `romantic`, `stationery`), mendukung keyboard (`Enter`/`Space`), memicu `requestStartGiftMusic()` sinkron di klik pertama, dan meniadakan transisi panjang saat `prefers-reduced-motion` aktif.
- **`ScratchPolaroid`** (`components/gift/ScratchPolaroid.tsx`): bingkai polaroid miring opsional (`-1.5deg` / `+1.5deg`) dengan lencana, caption `font-script` (`>= 20px`), serta mode `scratchable` berbasis Canvas 2D dan tombol aksesibel `"Buka foto langsung"` (`>= 44px`).
- **`NightAtmosphereLayer`** (`components/gift/NightAtmosphereLayer.tsx`): lapisan langit malam berbintang, kunang-kunang, dan lentera SVG JSX melayang (`pointer-events: none`, deterministik tanpa `Math.random()`) khusus fase malam `anniversary`, disertai penyesuaian kontras tinggi (`#FFF5E4` / `#D8CFE8` di atas `#1B1830`–`#241C34`) bagi seluruh komponen di atasnya.
- **`KeepsakeCard`** (`components/gift/KeepsakeCard.tsx`): kartu kenangan penutup fotogenik (`max-w-[380px]`) dalam 3 varian — `ticket` (`birthday-story`), `boarding-pass` (`anniversary`), dan `postmark` (`greeting-lite`).
- **Tekstur CSS Ringan (`app/globals.css`) & `UnlockScene` Taktil:** utility `.gift-paper-dots`, `.gift-letter-lines`, `.gift-stationery-grain`, `.gift-chunky-btn`, serta lipatan amplop & umpan balik goyang `.animate-gift-shake` + SFX pada `UnlockScene` tanpa mengubah kontrak keamanan verifikasi sandi server.

## Do's and Don'ts

### Do:
- **Do** rujuk dan implementasikan hanya kelima preset **tema** di `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) lewat token CSS `lib/themes.ts`.
- **Do** muat seluruh huruf lewat `next/font/google` (`Plus Jakarta Sans`, `Playfair Display`, `Caveat`, `Fredoka`) agar 100% terbundel lokal tanpa CDN.
- **Do** jaga kontras teks minimal `4,5:1` (WCAG AA) dan batas kontrol/input minimal `3,0:1` (WCAG 1.4.11), serta target sentuh minimal `44×44px` (`48px` untuk kontrol utama).
- **Do** tampilkan layar pembuka/pemuatan bertema segera di `/g` untuk menutupi jeda API `1,8–3,5` detik dan muat seluruh data **gift** dalam satu panggilan `getGift`.
- **Do** hormati `prefers-reduced-motion` pada seluruh transisi Framer Motion maupun `canvas-confetti`, dan jalankan audio hanya setelah ketukan pertama pengguna.
- **Do** gunakan istilah Bahasa Indonesia yang konsisten dengan `CONTEXT.md` (mis. **Pembeli**, **Penerima**, **Gift**, **Scene**, **Tema**, **Kode Order**, **Tautan Kelola**) dengan nada santai tapi sopan.

### Don't:
- **Don't** membuat palet warna baru yang menggantikan atau bertabrakan dengan 5 preset `docs/TEMPLATES.md` §4, dan **don't** memakai gradien ungu generik khas antarmuka AI.
- **Don't** menumpuk kartu di dalam kartu (*nested cards*) untuk membingkai teks pendek atau langkah formulir.
- **Don't** memuat GSAP di luar template `anniversary` atau memuat script/CSS/font dari CDN eksternal.
- **Don't** memakai huruf script (`Caveat`) untuk paragraf surat panjang, label kecil, pesan error, atau teks di bawah `20px`.
- **Don't** menampilkan nama, foto, surat, atau lagu pribadi nyata di `/demo/[templateId]` maupun contoh desain; seluruh konten demo wajib fiktif.
