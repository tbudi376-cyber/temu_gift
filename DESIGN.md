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

Sistem ini bersifat lintas-**template** dan lintas-**tema**: satu kerangka token warna (`lib/themes.ts`), tipografi lokal (`app/layout.tsx`), dan ritme gerak menopang tiga karakter pengalaman (`birthday-story` yang ceria dengan transisi sinematik antar **scene** di Fase 1, lalu `anniversary` dan `greeting-lite` pada fase berikutnya). Seluruh gaya gerak (`calm`, `playful`, `cinematic`) tunduk pada `prefers-reduced-motion`, audio hanya aktif setelah ketukan pertama penerima, dan layar pembuka di `/g` dirancang menyatu dengan suasana **tema** untuk menutupi jeda awal API Apps Script (`1,8–3,5` detik).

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

**Character:** Perpaduan sans-serif geometris yang bersih dan nyaman dibaca di layar HP (`>= 16px` untuk mencegah *auto-zoom* iOS Safari), dipadukan dengan serif editorial yang memberi bobot emosional pada judul pembuka, kalimat sapaan, dan penutup, serta sentuhan script tulisan tangan khusus tanda tangan dan caption polaroid.

### Hierarchy
- **Display (`font-serif`, `600`, `clamp(1.75rem, 5vw, 2.25rem)`, line-height `1.25`)**: Judul penutup `FinaleScene` (`text-[1.75rem] sm:text-4xl`) dan judul halaman pengantar.
- **Headline (`font-serif`, `600`, `clamp(1.375rem, 4vw, 1.875rem)`, line-height `1.35`)**: Baris sapaan utama `IntroScene`, judul `UnlockScene` (`1.5rem`), dan pertanyaan kuis di `QuizScene` (`1.375rem–1.5rem`).
- **Title (`font-sans`, `600`, `1.125rem`, line-height `1.4`)**: Subjudul surat, opsi penting, dan nama template.
- **Body (`font-sans`, `400`, `1rem` / `16px`–`1.0625rem` / `17px`, line-height `1.625`)**: Paragraf `LetterScene` (`max-w-[65ch]`), opsi kuis, input password (`16px` minimum di HP), serta deskripsi status.
- **Script (`font-script`, `400`, `1.25rem` / `20px`–`1.75rem` / `28px`, line-height `1.35`)**: Khusus tanda tangan `LetterScene` (`24px–28px`) dan caption polaroid `FinaleScene` (`20px–24px`).
- **Label (`font-sans`, `500`, `0.75rem`–`0.875rem`, line-height `1.4`)**: Petunjuk password, penghitung pertanyaan kuis (`Pertanyaan 1 dari 3`), status musik, dan credit `"Dibuat dengan Temu Waktu"`.

**The Local Font Only Rule.** Seluruh huruf wajib dimuat lewat `next/font/google` agar terbundel sebagai berkas `.woff2` lokal saat `output: 'export'` dan menghasilkan nol permintaan ke CDN eksternal (`fonts.googleapis.com` / `fonts.gstatic.com`).

**The Three-Pairing Ceiling Rule.** Sistem menggunakan tepat 3 keluarga huruf (`Plus Jakarta Sans`, `Playfair Display`, `Caveat`) untuk menjaga ukuran bundel halaman tetap ringan di koneksi seluler.

**The Script Restraint Rule.** Huruf script (`Caveat`) tidak boleh dipakai untuk isi surat panjang, opsi kuis, label formulir, pesan error, atau teks di bawah `20px` (`text-xl`).

## Layout

Tata letak menggunakan kolom tunggal terpusat yang nyaman dioperasikan satu tangan pada lebar HP `360px–430px` (`max-w-xl` / `576px` untuk panggung `SceneRunner`, `max-w-[65ch]` untuk lebar baca surat `LetterScene`, `max-w-md` / `448px` untuk kartu `UnlockScene`, dan `max-w-lg` / `512px` untuk `FinaleScene`). Kontainer luar `SceneRunner` menerapkan `min-h-[100dvh]` dengan bantalan *safe area* (`pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`), header indikator progres atas (`px-5 pt-4 pb-2`), dan `<main>` dengan `px-5 pt-6 pb-28` (`112px` ruang bawah) agar tombol utama tidak pernah tertutup kontrol mengambang (`MusicPlayer` di kanan bawah atau panel `"Atur Demo"` di kiri bawah).

Untuk menutupi jeda *cold start* API Apps Script (`1,8–3,5` detik), `/g` langsung menampilkan `GiftLoadingScreen` bertema sebelum masuk ke `UnlockScene` atau `SceneRunner` dari satu panggilan tunggal `getGift`. Seluruh kontrol interaktif memiliki area sentuh minimal `44×44px` (`44px` untuk pil musik & tombol tampil/sembunyi sandi; `48px` untuk tombol CTA utama, input sandi, opsi kuis, dan thumbnail pemilih foto polaroid).

## Elevation & Depth

Sistem ini mengutamakan **pelapisan tonal (*tonal layering*)** antara kanvas `--bg` dan permukaan `--surface` yang dipisahkan garis tepi tonal `1px` (`--border`), sehingga halaman terasa ringan seperti kertas surat di atas meja, bukan tumpukan kartu SaaS yang berat.

- **Flat-by-default (permukaan konten):** `LetterScene` dan `QuizScene` rata tanpa bayangan berat (`border border-[var(--border)] bg-[var(--surface)]`).
- **Ambient Lifted Polaroid & Floating Controls:**
  - `shadow-sm` (`0 1px 2px 0 rgb(0 0 0 / 0.05)`) untuk bingkai kertas `UnlockScene` pada preset terang (pada `midnight-gold`, hanya `border`).
  - `shadow-md` (`0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)`) untuk bingkai foto polaroid `FinaleScene` dan pil musik mengambang pada preset terang, diganti `ring-1 ring-[var(--border)]` atau `border-[var(--muted)]/45 shadow-lg shadow-black/40` pada `midnight-gold`.
  - `shadow-xl` untuk panel `EmbedMusicPlayer` dan drawer pengaturan demo.

**The Motion Cadence Rule.** Tiga preset gaya gerak (`MOTION_CONFIGS` di `lib/themes.ts`) mengatur ritme transisi `SceneRunner`, `IntroScene`, `LetterScene`, `UnlockScene`, dan `FinaleScene`:
- `calm`: durasi `0.7s`, stagger `0.14s`, kurva `[0.22, 1, 0.36, 1]`
- `playful`: durasi `0.5s`, stagger `0.08s`, kurva `[0.34, 1.56, 0.64, 1]`
- `cinematic`: durasi `0.95s`, stagger `0.18s`, kurva `[0.16, 1, 0.3, 1]`
Saat `prefers-reduced-motion: reduce` aktif, Framer Motion beralih ke `duration: 0.01s` tanpa pergeseran posisi dan `canvas-confetti` dinonaktifkan sepenuhnya.

## Shapes

- **Kartu surat, panel demo, & bingkai polaroid (`1rem` / `16px`, `rounded-2xl`):** Sudut lembut hangat untuk `LetterScene`, `UnlockScene`, panel embed musik, dan bingkai luar polaroid `FinaleScene`.
- **Tombol aksi, input sandi, opsi kuis, & foto di dalam polaroid (`0.75rem` / `12px`, `rounded-xl`):** Radius seragam yang ramah disentuh pada kontrol berdimensi tinggi `>= 48px`.
- **Thumbnail pemilih foto & ikon kecil (`0.5rem` / `8px`, `rounded-lg`):** Dipakai pada baris pemilih thumbnail `48×48px` di `FinaleScene`.
- **Pil mengambang & garis progres (`9999px`, `rounded-full`):** Dipakai untuk pil kontrol `MusicPlayer`, tombol `"Atur Demo"`, dan segmen indikator progres `4px` (`h-1`) di `SceneRunner`.
- **Foto media:** Rasio `4:3` (`aspect-[4/3]`) dengan `object-cover` dan atribut `alt` yang bersumber dari caption pembeli (atau fallback netral `"Foto kenangan ulang tahun"`).

## Components

### Primary CTA & Scene Navigation Buttons
- **Shape:** `rounded-xl` (`12px`), `min-h-[48px]`, lebar penuh di HP dan `sm:w-auto sm:min-w-[180px]`.
- **Color & States:** Latar `--primary`, teks `--on-primary`, `hover:opacity-95`, fokus jelas `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]`, `disabled:opacity-60`.

### Quiz Option Buttons (`QuizScene`)
- **Shape:** `rounded-xl` (`12px`), `min-h-[48px]`, `px-4 py-3`, teks rata kiri `16px` (`text-base`).
- **States:** Default `border-[var(--border)] bg-[var(--surface)]`; pilihan benar saat terjawab memakai `--primary` + `--on-primary`; pilihan keliru memakai `border-[var(--muted)] bg-[var(--bg)]` agar penekanan visual tidak terbalik. Memakai `aria-disabled` (bukan `disabled`) agar fokus keyboard tidak hilang ke `document.body`.

### Password Unlock Input (`UnlockScene`)
- **Shape:** `rounded-xl` (`12px`), `min-h-[48px]`, lebar penuh, ikon amplop + gembok tersegel di atas heading.
- **Border & Contrast:** Latar `--bg` di atas permukaan `--surface` dengan `border-[var(--muted)]/70` (`>= 3,17:1` di semua preset; berubah menjadi `border-[var(--primary)]` saat error) dan tombol tampil/sembunyi sandi `44×44px`.

### Letter Paper Surface (`LetterScene`)
- **Shape & Measure:** Kontainer tunggal `max-w-[65ch]`, `rounded-2xl` (`16px`), `border-[var(--border)]`, `bg-[var(--surface)]`, padding `px-6 py-7 sm:px-9 sm:py-9`, tanpa kartu bersarang.

### Polaroid Frame & Thumbnail Switcher (`FinaleScene`)
- **Shape:** Bingkai `rounded-2xl`, foto `aspect-[4/3] rounded-xl object-cover`, caption `font-script` (`>= 20px`) di bawah foto, pemilih thumbnail `48×48px` (`rounded-lg`) bila foto `> 1`, serta credit `"Dibuat dengan Temu Waktu"` di bagian bawah.

### Floating Music Control (`MusicPlayer`)
- **Shape & Behavior:** Pil `rounded-full` (`min-h-[44px]`), melayang di kanan bawah (`right-4 bottom-[max(1rem,env(safe-area-inset-bottom))]`), mendukung `none`, `library` (`<audio preload="none">`), dan `embed` tervalidasi (`<iframe>` hanya dipasang setelah ketukan pengguna, panel dapat ditutup lewat tombol `×` atau `Escape`).

## Do's and Don'ts

### Do:
- **Do** rujuk dan implementasikan hanya kelima preset **tema** di `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) lewat token CSS `lib/themes.ts`.
- **Do** muat seluruh huruf lewat `next/font/google` (`Plus Jakarta Sans`, `Playfair Display`, `Caveat`) agar 100% terbundel lokal tanpa CDN.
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
