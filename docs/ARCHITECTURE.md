# ARCHITECTURE — Temu Waktu Gift (struktur biaya nol)

Dokumen teknis untuk `PRD.md`. Menggantikan rancangan awal (Supabase + Vercel) dengan struktur biaya nol. Semua keputusan produk di PRD §2 tetap berlaku.

---

## 1. Gambaran

```
Penerima / Pembeli (browser HP)
        │  HTML/JS statis
        ▼
Cloudflare Pages  ──────────────  Next.js static export (scene, form, landing)
        │  fetch JSON (POST, text/plain)
        ▼
Google Apps Script web app  ◀── "API" (satu endpoint /exec, routing lewat field `action`)
        │                │
        ▼                ▼
Google Sheets (DB)   Google Drive (foto, bukti bayar)
        ▲
        └── Admin = membuka Sheet + menu "Temu Waktu" (Apps Script)
Trigger harian Apps Script = cron pembersihan
```

**Biaya infrastruktur: Rp0** (domain yang sudah ada tidak dihitung). Syarat: tetap di tier gratis Cloudflare dan akun Google biasa.

### Prinsip desain
1. **Endpoint Apps Script bersifat publik.** Siapa pun yang tahu URL `/exec` bisa memanggilnya. Semua action harus memvalidasi input, token, dan status; tidak ada rahasia di frontend.
2. **Lapisan `api` dapat ditukar.** Seluruh panggilan data di frontend lewat `lib/api/` (antarmuka `GiftApi`). Backend Sheets bisa diganti Supabase/D1 kelak tanpa menyentuh scene dan UI.
3. **Logika murni dipisah dari layanan Google.** Validasi, mesin status, pembuat kode/slug, dan pengecekan token ditulis sebagai fungsi murni (`apps-script/src/core/`) agar bisa diuji dengan Vitest di lokal.
4. **Jalur baca penerima ringan:** satu panggilan `getGift` per pembukaan; hindari panggilan berantai.

---

## 2. Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Frontend | Next.js (App Router) dengan `output: 'export'`, React, TypeScript | Baca `node_modules/next/dist/docs/` dulu; batasan static export (§3) |
| Styling | Tailwind CSS v4 | Token tema lewat CSS variables |
| Animasi | Framer Motion; GSAP hanya bila template memerlukan | Muat dinamis per template |
| Validasi | `zod` di frontend; validasi ulang manual di Apps Script | Skema yang sama dituangkan sebagai fungsi murni di `core/` |
| Hosting | Cloudflare Pages (gratis) | Aset statis tanpa batas; subdomain lewat CNAME. Verifikasi syarat layanan penggunaan komersial sebelum rilis |
| API | Google Apps Script web app (V8, TypeScript via `clasp`) | Deploy "Execute as: Me", akses "Anyone" |
| Database | Google Sheets | Satu spreadsheet, beberapa tab (§4) |
| File | Google Drive | Folder per order; bukti bayar tidak dibagikan |
| Cron | Time-driven trigger Apps Script | Harian |
| Anti-bot | Cloudflare Turnstile (opsional, disarankan) | Diverifikasi dari Apps Script via UrlFetch; periksa syarat/batas gratisnya |
| Musik library | File statis di `public/music/` | Hanya bila lisensi mengizinkan redistribusi (lihat §10) |

---

## 3. Batasan static export (konsekuensi)

Tidak tersedia: Route Handlers, Server Actions, middleware/proxy, `next/image` optimizer (pakai `images.unoptimized: true`), gambar OG dinamis, ISR/SSR.
Akibatnya:
- Rute dinamis (`/g/[slug]`, `/preview/[kode]`, `/kelola/[kode]`, `/lacak/[kode]`) dibuat sebagai **satu halaman klien** per kelompok yang membaca slug/kode dari `window.location.pathname`, lalu memanggil API.
- Cloudflare Pages merewrite jalur dinamis ke halaman itu lewat `public/_redirects`:
  ```
  /g/*        /g/index.html        200
  /preview/*  /preview/index.html  200
  /kelola/*   /kelola/index.html   200
  /lacak/*    /lacak/index.html    200
  ```
  (Uji perilaku rewrite dan `trailingSlash` pada spike Fase 0.)
- Halaman `/pesan/[templateId]` dan `/demo/[templateId]` memakai `generateStaticParams` (tiga template diketahui saat build).
- Open Graph: satu set gambar OG **statis dan generik** (per template atau satu untuk semua), tanpa konten gift. Ini sejalan dengan keputusan privasi PRD (FR-E7).
- Header (`noindex`, CSP, dll.) dipasang lewat `public/_headers`.

---

## 4. Model data (Google Sheets)

Satu spreadsheet "Temu Waktu Gift DB". Baris 1 = header. **Jangan** simpan rahasia mentah. Sheet hanya boleh dibagikan ke akun admin.

### Tab `Templates`
`id | name | description | schema_version | is_active | sort_order`

### Tab `Orders`
`order_code | template_id | status | manage_token_hash | buyer_name | buyer_whatsapp | price_idr | payment_proof_file_id | paid_at | reviewed_at | reject_reason | accepted_terms_at | draft_expires_at | created_at | updated_at | public_id | drive_folder_id | admin_preview_link`

- `status` ∈ `draft, awaiting_payment, in_review, active, expired, rejected, deleted`.
- `admin_preview_link` diisi rumus/skrip berupa tautan preview bertanda tangan admin (§6).

### Tab `Gifts`
`public_id | order_code | custom_slug | content_json | theme_json | password_hash | password_salt | password_hint | activated_at | expires_at | is_suspended | view_count | first_viewed_at | last_viewed_at`

- `content_json` ≤ 50.000 karakter per sel (batas Sheets); batas konten di zod jauh di bawah itu.

### Tab `Assets`
`asset_id | order_code | kind(photo|payment_proof) | drive_file_id | mime | size_bytes | created_at`

### Tab `Music`
`track_id | title | artist | license_source | license_url | file_path | mood | duration_sec | is_active`
`file_path` menunjuk ke `/music/<nama>.mp3` (aset statis). Menambah lagu = tambah baris + commit file + deploy.

### Tab `Reports`
`report_id | public_id | reason | note | status | created_at`

### Tab `Settings` (key | value)
`price_idr, active_days (365), draft_days (7), grace_days (30), admin_wa, qris_url, pay_instructions, terms_version`

### Tab `Audit`
`timestamp | admin_email | action | order_code | detail`

### Akses data
- Pencarian baris: `TextFinder` (cocok seluruh sel) atau membaca kolom kunci sekali ke memori; di skala ribuan baris cukup. Cache indeks kecil di `CacheService` bila perlu.
- **Semua penulisan** dibungkus `LockService.getScriptLock()` (`tryLock`) agar dua permintaan tidak bertabrakan; bila gagal kunci, kembalikan `SERVER_BUSY` dan klien mencoba ulang.
- Baca/tulis dalam batch (`getValues`/`setValues`), bukan sel per sel.

### Struktur Drive
```
Temu Waktu Gift/
 └─ orders/
     └─ <order_code>/        # foto (dibagikan "siapa pun dengan link" untuk tampil)
 └─ payment-proofs/          # TIDAK dibagikan; hanya pemilik (admin)
```
- Foto yang diunggah dikompres klien (≤ ~400 KB). Setelah `unlock`/`getGift` valid, API mengembalikan ID file; klien menampilkan lewat `https://drive.google.com/thumbnail?id=<ID>&sz=w1600`.
- Konsekuensi privasi: siapa pun yang tahu ID file dapat membukanya. ID acak panjang; untuk gift ber-password, ID baru dikirim setelah unlock. Tulis ini di Kebijakan Privasi.
- Hapus permanen memakai **Drive Advanced Service** (`Drive.Files.remove`), bukan sekadar `setTrashed`.

---

## 5. Mesin status

```
draft ──(submitOrder + setuju syarat)──▶ awaiting_payment
awaiting_payment ──(uploadPaymentProof)──▶ in_review
in_review ──(admin: Setujui)──▶ active
in_review ──(admin: Tolak + alasan)──▶ rejected ──(pembeli perbaiki + submit)──▶ awaiting_payment
active ──(expires_at lewat; trigger harian)──▶ expired
expired ──(admin: Perpanjang, dalam masa tenggang)──▶ active
draft | awaiting_payment ──(draft_expires_at lewat; trigger)──▶ deleted
* ──(admin: Hapus / trigger setelah masa tenggang)──▶ deleted
```

Semua transisi lewat fungsi murni `canTransition(from, to)` + `applyTransition()` yang menulis `Audit` bila aktornya admin. `is_suspended` adalah bendera terpisah pada `Gifts`.

Saat `deleted`: hapus permanen semua file Drive terkait, kosongkan `content_json`, `theme_json`, `password_*`, `buyer_whatsapp`; sisakan baris minimal di `Orders` (kode, template, status, tanggal).

---

## 6. API Apps Script

Satu endpoint. Semua panggilan **POST** dengan `Content-Type: text/plain;charset=utf-8` dan body berupa **string JSON** (menghindari preflight CORS; Apps Script tidak menangani `OPTIONS`). `GET ?action=ping` untuk cek hidup. **Uji CORS, batas ukuran body, dan latensi pada spike Fase 0** sebelum membangun lebih jauh.

Bentuk permintaan/respons:
```jsonc
// request
{ "action": "getGift", "slug": "...", "unlockToken": "..." }
// response
{ "ok": true, "data": { ... } }  |  { "ok": false, "error": { "code": "RATE_LIMITED", "message": "..." } }
```
Kode error: `INVALID_INPUT, NOT_FOUND, FORBIDDEN, LOCKED, EXPIRED, SUSPENDED, RATE_LIMITED, SERVER_BUSY, INTERNAL`.

### Action publik
| Action | Fungsi | Pengaman |
|---|---|---|
| `getPublicConfig` | harga, nomor WA, QRIS, instruksi bayar, versi syarat | cache 5 menit |
| `createOrder` | buat draft → `{orderCode, manageToken}` (token asli ditampilkan sekali) | honeypot, Turnstile, batas global |
| `getOrder` | ambil draft untuk diedit | `orderCode` + `manageToken` |
| `saveOrder` | simpan draft (konten, tema, musik, password, slug) | token, validasi, batas panjang |
| `submitOrder` | validasi lengkap + persetujuan syarat → `awaiting_payment` | token |
| `uploadPhoto` | `{orderCode, token, filename, mime, dataBase64}` → `{assetId}` | token, kuota 12 foto, ukuran, whitelist mime, cek magic bytes |
| `deletePhoto` | hapus satu foto draft | token |
| `uploadPaymentProof` | simpan bukti ke folder tak-dibagikan → `in_review` | token, ukuran/mime |
| `track` | status saja berdasarkan `orderCode` | batas per kode + global |
| `getPreview` | konten penuh untuk preview ber-watermark | token pembeli **atau** tanda tangan admin |
| `getGift` | konten gift aktif (atau `locked` + tema + hint) | status, password, token unlock |
| `unlock` | cek password → `unlockToken` berumur pendek | batas percobaan per gift |
| `view` | naikkan penghitung dibuka | dedupe, abaikan bot/preview/suspended |
| `report` | simpan laporan penerima | Turnstile, batas global |

### Token dan password
- `manageToken`: 32 byte acak (base64url); disimpan sebagai `HMAC-SHA256(HMAC_SECRET, token)`. Banding dengan perbandingan waktu-konstan.
- `unlockToken` = `base64url(payload).HMAC(HMAC_SECRET, payload)` dengan payload `{pid, exp}`; disimpan klien di `sessionStorage`; berlaku 12 jam. (Cookie lintas-situs ke Apps Script tidak praktis.)
- Password gift: `HMAC-SHA256(HMAC_SECRET, salt + password)` dengan garam per gift. Lebih sederhana dari bcrypt; cukup untuk kunci hadiah, bukan kelas keamanan perbankan. Batasi percobaan.
- Gift terkunci hanya mengembalikan `{locked:true, templateId, theme, hint}`, **tanpa konten dan tanpa ID file foto**.
- Tanda tangan admin untuk preview: `HMAC(ADMIN_SECRET, orderCode)`; `admin_preview_link` berisi `/preview/<kode>?a=<tanda tangan>`. Hanya admin (pemilik Sheet) yang melihat tautan itu.

### Rate limit
Apps Script **tidak melihat IP klien**. Karena itu: batas **per objek** (per order, per slug, per kode) dan **global**, memakai `CacheService` (penghitung dengan TTL), ditambah honeypot dan Turnstile pada aksi pembuatan/laporan.

| Aksi | Batas awal |
|---|---|
| `createOrder` | 20/jam global + Turnstile |
| `uploadPhoto` | 40/jam per order |
| `track` | 10/10 menit per kode, 60/10 menit global |
| `unlock` | 5/15 menit per gift (catat: bisa dipakai penyerang untuk mengunci pemilik; terima sebagai trade-off) |
| `report` | 20/jam global + Turnstile |

### Kuota dan performa
- Kuota Apps Script akun biasa: antara lain 30 eksekusi simultan per pengguna dan 6 menit per eksekusi; UrlFetch 20.000/hari (hanya panggilan **keluar**, mis. verifikasi Turnstile). Panggilan pertama (cold start) bisa lambat beberapa detik; tutupi dengan layar loading di scene pembuka.
- Hindari panggilan berantai; satu `getGift` mengembalikan semua yang diperlukan.
- **Uji beban** sebelum rilis (mis. 30–50 pembukaan bersamaan) dan catat hasilnya di `docs/DECISIONS.md`.

---

## 7. Panel admin = Google Sheet

Skrip terikat/terdeploy menambah menu **"Temu Waktu"** di spreadsheet (`onOpen`):

| Menu | Aksi |
|---|---|
| Setujui order terpilih | `in_review → active`; set `activated_at`, `expires_at = + active_days`; buat `public_id` |
| Tolak order terpilih | minta alasan (prompt); `→ rejected` |
| Perpanjang order terpilih | minta jumlah hari; perpanjang `expires_at` |
| Tangguhkan / Aktifkan kembali | ubah `is_suspended` |
| Hapus permanen order terpilih | konfirmasi ganda; hapus konten + file Drive |
| Buat kode pengujian | pembuatan order uji internal |

- Baris order terpilih = baris aktif; aksi memeriksa status sah lewat `canTransition`.
- Kolom `admin_preview_link` dan `payment_proof` (tautan Drive) memungkinkan tinjau isi dan bukti bayar tanpa web admin.
- Form edit order oleh admin: buka tautan `/kelola/<kode>?a=<tanda tangan admin>` (komponen form yang sama, mode admin).
- Setiap aksi menulis `Audit` dengan `Session.getActiveUser().getEmail()`.
- Siapa yang boleh mengedit Sheet = kontrol akses admin. Batasi pembagian ke akun yang dipercaya; aktifkan verifikasi 2 langkah pada akun pemilik.

---

## 8. Struktur repo

```
temu-waktu-gift/
├─ AGENTS.md
├─ docs/
├─ apps-script/                 # clasp
│  ├─ appsscript.json           # termasuk Advanced Service Drive
│  ├─ src/
│  │  ├─ Code.ts                # doPost/doGet → router action
│  │  ├─ core/                  # fungsi MURNI: status, validasi, kode, slug, token, ratelimit
│  │  ├─ sheets.ts  drive.ts  auth.ts  admin.ts  cron.ts  turnstile.ts
│  └─ tests/                    # Vitest untuk core/
├─ app/
│  ├─ (marketing)/              # landing, katalog, syarat, privasi
│  ├─ demo/[templateId]/        # generateStaticParams
│  ├─ pesan/[templateId]/       # generateStaticParams
│  ├─ g/page.tsx  preview/page.tsx  kelola/page.tsx  lacak/page.tsx   # halaman klien
├─ templates/{birthday-story,anniversary,greeting-lite}/
├─ components/{gift,order}/
├─ lib/
│  ├─ api/ (types.ts, index.ts, gas.ts)     # antarmuka GiftApi + implementasi Apps Script
│  ├─ themes.ts  image.ts  embed.ts  slug.ts
├─ public/{_redirects,_headers,music/,og/}
└─ next.config.ts               # output:'export', images.unoptimized
```

`TemplateDefinition` dan `SceneRunner` sama seperti rancangan awal (satu objek definisi per template; form order dihasilkan dari `formSteps`).

---

## 9. Format `gift.json`

Tidak berubah (`content_json` dan `theme_json` pada tab `Gifts`). Kerangka umum:

```jsonc
{
  "meta": { "templateId": "birthday-story", "schemaVersion": 1, "lang": "id" },
  "recipient": { "name": "string(1..40)", "nickname": "string(0..30)" },
  "sender":    { "name": "string(1..40)" },
  "music": { "mode": "library | embed | none", "trackId": "string?", "embedUrl": "string?" },
  "photos": [ { "assetId": "string", "caption": "string(0..80)" } ],
  "scenes": { /* khusus template, lihat TEMPLATES.md */ }
}
// theme: { "presetId": "rose|midnight-gold|sage|sunset|ocean", "motion": "calm|playful|cinematic" }
```

Aturan: semua string = teks biasa; batas panjang ditegakkan di frontend **dan** Apps Script; `photos[].assetId` harus milik order yang sama; `embedUrl` hanya dari host `open.spotify.com`, `youtube.com`, `www.youtube.com`, `youtu.be`, `music.youtube.com` dan diubah ke URL embed resmi di server.

---

## 10. Hal-hal lain

**Kode order & slug.** Kode order `TW-` + 8 karakter dari alfabet tanpa karakter ambigu. Slug kustom: kata dari pembeli + sufiks acak 4 karakter (mis. `dina-ultah-k7p2`), 8–40 karakter, daftar kata terlarang ditolak, keunikan dicek di `Gifts`.

**Preview ber-watermark.** Komponen `Watermark` menutup layar (teks diagonal berulang + banner "Preview, belum aktif"), tanpa tombol bagikan, `noindex`. Tidak menambah penghitung dibuka. Watermark tidak mencegah tangkapan layar; tujuannya mencegah preview dipakai sebagai gift gratis.

**Musik library.** File di `public/music/` dilayani CDN Cloudflare (gratis). **Hanya** unggah lagu yang lisensinya mengizinkan redistribusi file; catat sumber dan URL lisensi di tab `Music` dan `docs/ASSETS.md`. Embed Spotify/YouTube tidak menyimpan file apa pun.

**Penghitung dibuka.** Klien memanggil `view` setelah scene pertama dimulai; dedupe dengan `localStorage` + kunci cache server; abaikan preview dan gift yang ditangguhkan.

**Cron harian** (`cron.ts`, satu trigger): (a) hapus draft/awaiting_payment yang melewati `draft_expires_at` beserta file; (b) `active → expired` bila `expires_at` lewat; (c) hapus permanen gift `expired` setelah `grace_days` dan kosongkan data pribadi. Selesaikan dalam batas 6 menit per eksekusi (proses per batch; lanjut esok hari bila banyak). Tulis ringkasan ke `Audit`.

**Header & CSP** (`public/_headers`, sesuaikan saat uji): `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Robots-Tag: noindex, nofollow` untuk `/g/*`, `/preview/*`, `/kelola/*`, `/lacak/*`. CSP: `connect-src` ke domain sendiri + `script.google.com` + `script.googleusercontent.com`; `img-src` ke domain sendiri, `data:`, `drive.google.com`, `*.googleusercontent.com`; `frame-src` hanya YouTube/Spotify; `media-src` domain sendiri.

**Konfigurasi.**
- Frontend (build): `NEXT_PUBLIC_API_URL` (URL `/exec`), `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- Apps Script (Script Properties): `SHEET_ID`, `DRIVE_ROOT_FOLDER_ID`, `HMAC_SECRET`, `ADMIN_SECRET`, `TURNSTILE_SECRET`.
- Sertakan `.env.example`; **jangan** commit rahasia.

---

## 11. Pengujian minimum

- Unit (Vitest): semua fungsi `core/` (transisi status, validasi per template, kode/slug, token, rate limit) dan zod di frontend.
- Spike Fase 0 (tuliskan hasilnya): CORS dari Cloudflare Pages ke `/exec`, batas ukuran body untuk `uploadPhoto`, latensi dingin/hangat, rewrite `_redirects`, perilaku `thumbnail?id=` di WhatsApp in-app browser.
- Keamanan: panggil API langsung tanpa token; coba tebak kode order; `view-source` gift ber-password tidak memuat konten/ID foto; payment-proof tidak bisa dibuka tanpa akses Drive pemilik.
- Beban: simulasi pembukaan bersamaan; catat kuota/error.
- Manual: Android Chrome, WhatsApp in-app browser, iOS Safari, `prefers-reduced-motion`.
- Gerbang: `npm run lint`, `npx tsc --noEmit`, `npm run build` (frontend) dan `clasp`/Vitest bersih (Apps Script).

---

## 12. Jalur pindah (bila perlu)

Tanda saatnya pindah ke backend lain (Supabase atau Cloudflare D1 + R2): waktu muat gift sering > beberapa detik, muncul error kuota/konkurensi, atau volume order membuat risiko foto di Drive tidak lagi dapat diterima. Karena semua akses data lewat `GiftApi`, pindah berarti menulis implementasi baru + skrip migrasi data, bukan menulis ulang UI.
