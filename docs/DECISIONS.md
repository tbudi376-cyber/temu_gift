# Keputusan Teknis — Temu Waktu Gift

## Catatan Ambiguitas Awal Antar Dokumen (Pra-Fase 0)

Dicatat sebelum memasuki Fase 0 agar menjadi acuan saat implementasi dan spike, tanpa membuka ulang keputusan terkunci di `docs/PRD.md` §2.

### 1. Referensi `seed.sql` di `docs/TEMPLATES.md` §5 vs `setupDatabase()` di Apps Script
- **Temuan:** `docs/TEMPLATES.md` §5 (baris 139) menyebut bahwa setiap template menyertakan `demoContent` yang dipakai oleh `/demo/[templateId]`, katalog, dan `seed.sql`.
- **Ketidaksesuaian:** Arsitektur biaya nol (`docs/ARCHITECTURE.md` §2, §4 dan `docs/ANTIGRAVITY_PROMPTS.md` Fase 0) tidak memakai database SQL; penyimpanan memakai Google Sheets dan inisialisasi tab + data awal (`Templates` dan `Settings`) dilakukan oleh fungsi `setupDatabase()` di Google Apps Script.
- **Ketetapan:** Abaikan referensi `seed.sql`; gunakan `setupDatabase()` di Apps Script untuk mengisi tab `Templates` dan `Settings` (terverifikasi idempoten pada Fase 0), sementara `demoContent` tetap berada di kode frontend untuk `/demo/[templateId]` dan katalog.

### 2. Pengaturan `trailingSlash` di `next.config.ts` vs Rewrite `public/_redirects` *(TERTUTUP — HASIL SPIKE FASE 0)*
- **Temuan awal:** `docs/ARCHITECTURE.md` §3 dan §8 mendefinisikan `output: 'export'` dan rewrite `public/_redirects` berupa `/g/* -> /g/index.html`, `/preview/* -> /preview/index.html`, `/kelola/* -> /kelola/index.html`, dan `/lacak/* -> /lacak/index.html`.
- **Hasil uji nyata di Cloudflare Pages (28 Nov 2026):**
  - Percobaan 1 (`trailingSlash: true` + `/g/* /g/index.html 200`): **GAGAL (`HTTP 404`)**. Cloudflare Pages menerapkan *pretty URLs* (`/g/index.html` → `308 /g/`) dan mengabaikan aturan rewrite ketika tujuan (`/g/index.html`) cocok dengan pola sumber (`/g/*`) untuk mencegah *infinite loop*.
  - Percobaan 2 (`trailingSlash: false` + `/g/* /g 200`, `/preview/* /preview 200`, `/kelola/* /kelola 200`, `/lacak/* /lacak 200`): **LULUS (`HTTP 200` tanpa redirect/loop)** untuk `/g/uji-spike-123`, `/g/uji-spike-123/`, `/preview/TW-TEST1234`, `/kelola/TW-TEST1234`, dan `/lacak/TW-TEST1234`.
- **Keputusan final (terkunci):** Gunakan `trailingSlash: false` di `next.config.ts`, aturan rewrite tanpa `/index.html` (`/g/* /g 200`, dst.) di `public/_redirects`, dan pasang `X-Robots-Tag: noindex, nofollow` pada **kedua** bentuk jalur (`/g` dan `/g/*`, dst.) di `public/_headers`. Komponen klien wajib menormalkan slash di akhir `window.location.pathname`.

### 3. Potensi Bentrok Rute `/pesan/sukses` dengan `/pesan/[templateId]` *(TERTUTUP — HASIL BUILD FASE 2)*
- **Temuan:** `docs/ANTIGRAVITY_PROMPTS.md` Fase 2 (butir 3) meminta halaman `/pesan/[templateId]` dan `/pesan/sukses`, sedangkan `docs/ARCHITECTURE.md` §3 dan §8 mencatat `/pesan/[templateId]` memakai `generateStaticParams` (untuk 3 ID template: `birthday-story`, `anniversary`, `greeting-lite`).
- **Hasil uji nyata build Fase 2 (`next build --webpack`, `output: 'export'`, `trailingSlash: false`):** **LULUS tanpa konflik.** Next.js 16 App Router memprioritaskan segmen statis `app/pesan/sukses/page.tsx` di samping `app/pesan/[templateId]/page.tsx` (`dynamicParams = false`, `generateStaticParams` untuk `birthday-story`). Build menghasilkan **kedua** berkas `out/pesan/sukses.html` dan `out/pesan/birthday-story.html` dengan `<meta name="robots" content="noindex, nofollow" />`, sementara validasi server (`isOrderableTemplateId`) maupun frontend (`getTemplate`) menolak `"sukses"` dan nilai di luar template aktif.

---

## Fase 0 — Keputusan Teknis & Hasil Spike (28 November 2026)

### Keputusan Teknis Baru (Fase 0)

1. **Bundling Apps Script dengan `esbuild` untuk `@google/clasp` v3.4.1**
   - **Konteks:** `@google/clasp` v3.x telah menghapus transpiler TypeScript bawaan (`ts2gas`).
   - **Keputusan:** Tambah `apps-script/build.mjs` berbasis `esbuild` yang membundel `apps-script/src/Code.ts` ke `apps-script/dist/Code.js` (format IIFE dengan pembungkus fungsi global `doGet`, `doPost`, `setupDatabase`) dan menyalin `appsscript.json` ke `apps-script/dist/appsscript.json`. `.clasp.json` diarahkan ke `"rootDir": "dist"`. Fungsi murni di `apps-script/src/core/` tetap diimpor langsung oleh Vitest.
2. **Helper perbandingan waktu-konstan murni (`timingSafeEqual`)**
   - **Keputusan:** Ditempatkan di `apps-script/src/core/crypto.ts` tanpa dependensi `node:crypto` agar kompatibel dengan runtime Google Apps Script V8 sekaligus dapat diuji unit di Vitest. Dipakai oleh `verifySpikeKey` pada Fase 0 dan akan dipakai ulang untuk verifikasi token/HMAC pada Fase 1–3.
3. **Kunci versi `typescript@^5.9.3` (pure JS)**
   - **Konteks:** `typescript@7.0.2` (kompiler native Go) belum menyediakan binari `@typescript/typescript-android-arm64`, sehingga gagal di perangkat pengembangan Android ARM64.
   - **Keputusan:** Mengunci `typescript` ke `^5.9.3` (pure JS, didukung resmi Next.js 16.4.6, Vitest 5.1.2, dan desktop/CI) di root repo maupun `apps-script/`.
4. **Catatan lingkungan Android lokal (FUSE `noexec` & SWC WASM)**
   - **Konteks:** Workspace `/sdcard/temu_gift` berada pada mount FUSE `noexec` tanpa symlink, dan Next.js 16.4.6 tidak menyertakan binari `@next/swc-android-arm64`.
   - **Keputusan:** Di perangkat Android lokal, eksekusi `node_modules` dijalankan melalui cache f2fs lokal `$HOME/.cache/temu_gift-exec` dengan `@next/swc-wasm-nodejs@16.4.6` (`--no-save`, `--webpack`, `NEXT_TEST_WASM_DIR`) sementara seluruh kode sumber, `package.json`, dan `package-lock.json` tetap standar di `/sdcard/temu_gift` sehingga desktop dan Cloudflare Pages CI berjalan langsung dengan `npm ci && npm run build`.
5. **Cloudflare Pages via Wrangler 4.169.0**
   - **Konteks:** `wrangler pages project create` pada Wrangler 4.169.0 secara default mendelegasikan proyek baru ke Cloudflare Workers Static Assets kecuali diberi flag `--force` saat pembuatan pertama kali.
   - **Keputusan:** Proyek Pages `temu-waktu-gift-spike` dibuat dengan `wrangler pages project create ... --force`; deploy berikutnya berjalan normal via `wrangler pages deploy out` tanpa `--force`.
6. **Validasi font lokal `next/font/google`**
   - **Hasil:** `Plus_Jakarta_Sans` melalui `next/font/google` terbundel lokal sebagai 4 berkas `.woff2` di `out/_next/static/media/`, dan pemeriksaan `grep` atas seluruh `out/` memastikan **0 URL eksternal** ke `fonts.googleapis.com` atau `fonts.gstatic.com`.

### Hasil Uji Nyata `setupDatabase()` & 5 Spike Teknis

Lingkungan uji:
- Frontend preview: `https://temu-waktu-gift-spike.pages.dev` (Cloudflare Pages, Next.js 16.4.6 static export)
- Backend API: Google Apps Script Web App deployment `@7` (`executeAs: USER_DEPLOYING`, `access: ANYONE_ANONYMOUS`, Drive Advanced Service v2)
- Database: Google Sheet container-bound "Temu Waktu Gift DB"

| Uji | Hasil | Bukti & Angka Terukur | Implikasi Arsitektur |
|---|---|---|---|
| **`setupDatabase()`** | **LULUS** | Eksekusi di Apps Script Editor (`ok: true`): seluruh 8 tab (`Templates`, `Orders`, `Gifts`, `Assets`, `Music`, `Reports`, `Settings`, `Audit`) berstatus `verified`, `seededRows: 0` (idempoten, tidak menimpa data yang sudah ada), `extraTabs: []`. | Skema Sheets siap untuk Fase 1 tanpa migrasi merusak. |
| **Spike (a) — CORS dari Cloudflare Pages ke `/exec`** | **LULUS** | `POST` dengan `Content-Type: text/plain;charset=utf-8` dari origin `https://temu-waktu-gift-spike.pages.dev` ke `/exec` berhasil mengembalikan `{"ok":true,"data":{"status":"ok","service":"temu-waktu-gift","phase":0,"method":"POST","serverMs":2}}` (`clientMs: 3113 ms`), tanpa error preflight CORS dan tanpa blokir CSP (`connect-src` mencakup `script.google.com` & `script.googleusercontent.com`). | Pola single-endpoint `POST text/plain` valid di browser produksi. |
| **Spike (b) — `spike_upload` ~500 KB × 12 berurutan + `Drive.Files.remove`** | **LULUS** | Payload JPEG ~521 KB (~711.400 karakter base64 per permintaan) berhasil diunggah berurutan ke Drive tanpa error batas ukuran body: pada sesi ke-2 yang diukur penuh, foto #1–#8 sukses seluruhnya (Client `5.150–8.073 ms`, rata-rata `~6,9 detik/foto`; Server `3.077–5.253 ms`, rata-rata `~4,6 detik/foto`), lalu foto #9–#12 ditolak dengan `RATE_LIMITED` tepat saat batas pengaman 20 file folder `_spike` tercapai (12 file dari uji awal + 8 file sesi ke-2 = 20 file tersimpan). Estimasi total 12 foto ~521 KB berurutan: `~83 detik` (±1,4 menit; lebih cepat pada target kompresi produksi ≤ 400 KB). Uji `spike_cleanup` berikutnya menghapus permanen seluruh 20 berkas (`removedCount: 20, failedIds: [], serverMs: 5558 ms`) melalui `Drive.Files.remove`. | Unggah foto via base64 ke Apps Script layak untuk paket 12 foto dengan progres per berkas & retry di Fase 2; Drive Advanced Service v2 (`Drive.Files.remove`) terkonfirmasi berjalan untuk hapus permanen Fase 3. |
| **Spike (c) — Latensi dingin vs hangat (`spike_latency`)** | **LULUS (dengan catatan)** | Pengukuran dari browser Pages: sampel berurutan mencatat Client `1.791–3.341 ms`, Server `691–2.009 ms`, baca Sheet `690–2.008 ms` (uji CLI awal: `sheetReadMs: 1.131 ms`, `serverMs: 1.132 ms`). Seluruh sampel melaporkan `coldStartHint: true` karena GAS tidak menjamin persistensi variabel global antar permintaan web app. | Latensi 1,8–3,4 detik dapat diterima untuk pembukaan gift **dengan syarat**: (1) satu panggilan `getGift` mengembalikan seluruh data (tanpa waterfall), (2) layar pembuka/loading di `/g` menutupi jeda 2–3,5 detik, dan (3) cache lintas permintaan memakai `CacheService`, bukan variabel memori JS. |
| **Spike (d) — `_redirects` & `trailingSlash`** | **LULUS** | Setelah mengganti ke `trailingSlash: false` + `/g/* /g 200` (beserta `/preview/*`, `/kelola/*`, `/lacak/*`), seluruh rute (`/g`, `/g/uji-spike-123`, `/g/uji-spike-123/`, `/preview/TW-TEST1234`, `/kelola/TW-TEST1234`, `/lacak/TW-TEST1234`) mengembalikan `HTTP 200` langsung tanpa redirect/loop, dengan `X-Robots-Tag: noindex, nofollow`, dan halaman `/g` membaca `Slug terbaca: uji-spike-123`. Halaman `/` tetap `HTTP 200` tanpa `noindex` (indexable). | Pola rute dinamis static export di Cloudflare Pages tervalidasi penuh. |
| **Spike (e) — `thumbnail?id=` di WhatsApp in-app browser** | **LULUS** | Tautan `https://temu-waktu-gift-spike.pages.dev/g/uji-spike-123/?img=<fileId>` dibuka di WhatsApp in-app browser Android: halaman menampilkan `Pathname: /g/uji-spike-123`, `Slug terbaca: uji-spike-123`, `Status muat gambar: Berhasil tampil`, dan gambar `https://drive.google.com/thumbnail?id=<fileId>&sz=w1600` tampil utuh tanpa ikon pecah maupun prompt login Google. | Penyajian foto via Google Drive `thumbnail?id=&sz=w1600` layak untuk penerima dari WhatsApp Android. *(Catatan: iOS Safari tetap perlu diuji pada Fase 1/5 sesuai rencana pengujian.)* |

### Keputusan Kelayakan Arsitektur (Go/No-Go Fase 0 → Fase 1)
**GO — Arsitektur biaya nol layak dilanjutkan ke Fase 1.** Seluruh 5 uji spike (a)–(e), `setupDatabase()`, dan penghapusan permanen `Drive.Files.remove` lulus. Tindak lanjut keamanan sebelum Fase 1: hapus `SPIKE_SECRET` dari Script Properties dan hapus/ganti endpoint `spike_*` saat mengimplementasikan action Fase 1 di `apps-script/src/Code.ts`.

---

## Fase 1 — Keputusan Teknis & Hasil Uji Live (29 November 2026)

### Keputusan Teknis Baru (Fase 1)

1. **Kriptografi & Parser URL Murni Bebas-Node/Bebas-`URL` di `apps-script/src/core/`**
   - **Konteks:** Runtime Google Apps Script V8 tidak menyediakan `node:crypto`, `Buffer`, `TextEncoder`/`TextDecoder`, maupun konstruktor global `new URL()` dengan dukungan penuh seperti browser/Node, sementara seluruh logika `core/` harus dapat diuji unit langsung di Vitest sekaligus dibundel `esbuild` ke GAS.
   - **Keputusan:** Menulis implementasi SHA-256, HMAC-SHA256, UTF-8, dan base64url murni ES2020 di `apps-script/src/core/crypto.ts` (diuji paritas byte-per-byte terhadap `node:crypto` di Vitest), serta parser string/regex murni untuk `embedUrl` di `apps-script/src/core/embed.ts` (dan padanannya di `lib/embed.ts`).
2. **Handler Action Berbasis Dependency Injection (`core/handlers.ts`)**
   - **Keputusan:** Memisahkan `handleGetPublicConfig`, `handleGetGift`, `handleUnlock`, dan `handleView` ke `apps-script/src/core/handlers.ts` dengan antarmuka `GiftRepository` & `CacheStore`, sehingga isolasi keamanan (termasuk bukti bahwa `getGift` gift terkunci tidak membaca tab `Assets` dan tidak membocorkan konten/ID foto) teruji otomatis di Vitest sebelum deploy ke GAS.
3. **Tanpa Fallback `HMAC_SECRET` & Fail-Closed Metadata Sandi**
   - **Keputusan:** `getHmacSecret()` di `apps-script/src/auth.ts` wajib membaca Script Property `HMAC_SECRET` (`>= 16` karakter, disarankan `>= 32`) tanpa fallback hardcoded dan mengembalikan error `INTERNAL` bila belum diatur; `inspectPasswordProtection()` di `core/handlers.ts` bersifat fail-closed (`INTERNAL`) apabila `passwordHash` ada tanpa `passwordSalt`.
4. **Runner Vitest Frontend + 5 Preset Tema WCAG AA + 3 Font Lokal `DESIGN.md`**
   - **Keputusan:** Menambahkan `vitest` (`vitest.config.ts`) di root repo untuk menguji skema Zod v4 `birthday-story`, `lib/embed.ts`, dan rasio kontras WCAG 2.1 seluruh 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) di `lib/themes.ts` (`>= 4,99:1` pada seluruh pasangan teks/aksi; batas input `>= 3,17:1` untuk WCAG 1.4.11). Pasangan 3 font lokal `Plus_Jakarta_Sans`, `Playfair_Display`, dan `Caveat` via `next/font/google` dibekukan ke `DESIGN.md` via `impeccable`.
5. **Seeding Data Demo Fiktif Idempoten (`seedDemoBirthdayStoryGifts()`)**
   - **Keputusan:** Menambahkan fungsi global `seedDemoBirthdayStoryGifts()` di `apps-script/src/sheets.ts` (ber-`LockService`) yang secara idempoten menambahkan baris pasangan aktif di `Orders` (`TW-DEMO0001`, `TW-DEMO0002`) dan `Gifts` (`demo-sari-bimo` terbuka, `demo-sari-kunci` ber-password `"bintang25"`) tanpa mengubah atau menghapus baris lama di Google Sheet uji.

### Hasil Uji Live Deployment `@8` & Cloudflare Pages Preview

Lingkungan uji:
- Backend API: Google Apps Script Web App deployment `@8` (`AKfycbwmqXXu16LaRk-WGS8HOcn0h3gOzLib9U640iZAUONfAp78c9BLqCLmUM68tLdWLUMXJA`)
- Frontend preview: `https://fase-1.temu-waktu-gift-spike.pages.dev` (Cloudflare Pages, branch `fase-1`, `NEXT_PUBLIC_API_URL` menuju `@8`)

| Uji Live | Hasil | Bukti & Angka Terukur |
|---|---|---|
| **`GET ?action=ping` & `POST ping`** | **LULUS** | `GET`: `ok: true, phase: 1, method: "GET", serverMs: 4`. `POST`: `1898 ms`, `ok: true, phase: 1, method: "POST", serverMs: 1`. |
| **`POST spike_latency` (endpoint Fase 0)** | **DITOLAK (LULUS)** | Mengembalikan `{"ok":false,"error":{"code":"INVALID_INPUT","message":"Action tidak dikenali pada Fase 1."}}`. |
| **`POST getPublicConfig` (dingin vs cache)** | **LULUS** | Panggilan #1 `2952 ms` (`priceIdr: 35000`, 3 template aktif); panggilan #2 (cache `CacheService` 5 menit) `1225 ms`. |
| **`seedDemoBirthdayStoryGifts()` di Sheet DB** | **LULUS** | Eksekusi di Apps Script Editor menambahkan `ordersAdded: 2, giftsAdded: 2` (`TW-DEMO0001`/`demo-sari-bimo`, `TW-DEMO0002`/`demo-sari-kunci`) tanpa menyentuh baris lama. |
| **`POST getGift` (`demo-sari-bimo` tanpa kunci)** | **LULUS** | `2147 ms`, `ok: true`, `locked: false`, `templateId: "birthday-story"`, `theme: { presetId: "rose", motion: "calm" }`, konten lengkap Sari & Bimo. |
| **`POST getGift` (`demo-sari-kunci` TANPA token)** | **LULUS (0 BOCOR)** | `2864 ms`, `ok: true`, `data` HANYA memuat `["locked","publicId","templateId","theme","hint"]` (`midnight-gold`, `cinematic`), `containsSari/Bimo/content/photos/photoUrls/drive.google.com` seluruhnya `false`. |
| **`POST unlock` (`demo-sari-kunci`)** | **LULUS** | Sandi salah (`"salah-uji"`): `1949 ms`, `error.code: "FORBIDDEN"`. Sandi benar (`"bintang25"`): `1929 ms`, `ok: true`, `unlockToken` 2 bagian + `expiresAt` 12 jam. |
| **`POST getGift` (`demo-sari-kunci` DENGAN token)** | **LULUS** | `1742 ms`, `ok: true`, `locked: false`, mengembalikan konten lengkap (`"Selamat Ulang Tahun ke-25!"`). |
| **`POST view` (`demo-sari-bimo`, dedupe 30 menit)** | **LULUS** | Panggilan #1: `3304 ms`, `{"ok":true,"data":{"counted":true}}`. Panggilan #2 (`viewerKey` sama): `2137 ms`, `{"ok":true,"data":{"counted":false}}`. |
| **Cloudflare Pages Preview (`fase-1`)** | **LULUS (HTTP 200)** | `/` & `/demo/birthday-story` `HTTP 200`; `/g/demo-sari-bimo` & `/g/demo-sari-kunci` `HTTP 200` dengan `x-robots-tag: noindex, nofollow`. `out/`: 0 URL Google Fonts CDN, 0 GSAP. |

---

## Fase 2 — Keputusan Teknis & Hasil Verifikasi Lokal (30 November 2026)

### Keputusan Teknis Baru (Fase 2)

1. **Isolasi Draf dengan `public_id` Kosong sampai Aktivasi Admin (Fase 3)**
   - **Konteks:** Draf order perlu menyimpan isi gift, tema, kata sandi, dan `custom_slug` di tab `Gifts`, tetapi tidak boleh pernah bisa dibuka dari `/g/[slug]` sebelum admin menyetujui.
   - **Keputusan:** `createOrder` menulis baris `Orders` (`status: "draft"`, `public_id: ""`) dan baris `Gifts` (`public_id: ""`, `order_code`). Karena `findGiftBySlugOrPublicId` mengabaikan baris ber-`public_id` kosong (dan `evaluateGiftAccess` menolak status non-aktif), draf terlindungi dua lapis dari akses `/g/[slug]`, sementara pencarian bentrokan `custom_slug` memakai `findGiftByCustomSlug` (mencocokkan `custom_slug` maupun `public_id` case-insensitive termasuk baris demo `demo-sari-bimo`/`demo-sari-kunci`, mengabaikan order `deleted`).
2. **Validasi Ketat Berlapis pada `awaiting_payment` & `uploadPaymentProof`**
   - **Keputusan:** Saat `order.status === "awaiting_payment"`, `saveOrder` beralih ke mode ketat penuh (`validateBirthdayStoryContent` + kontak pembeli wajib + `validateThemeConfig` + `music.trackId` aktif) sehingga draf yang sudah disubmit tidak dapat dikosongkan lagi sebelum tinjauan admin. Sebagai *defense-in-depth*, `uploadPaymentProof` memvalidasi ulang seluruh kelengkapan konten, kontak pembeli, `acceptedTermsAt`, `themeJson`, dan `customSlug` sebelum transisi `awaiting_payment -> in_review` via `canTransition`.
3. **Pertahanan Dua Lapis Google Sheets Formula Injection & Penjagaan TOCTOU di Dalam `LockService`**
   - **Konteks:** Audit Keamanan read-only (§D) mengidentifikasi risiko *Google Sheets Formula Injection* (via `buyerName`/`passwordHint` diawali `=`, `+`, `-`, `@`) dan *TOCTOU* antar pemeriksaan pra-kunci dengan penulisan di `sheets.ts`.
   - **Keputusan:**
     - Menolak prefiks pemicu formula (`=`, `+`, `-`, `@`, `\t`, `\r`, `\n`) di `apps-script/src/core/order-validation.ts` dan `lib/order-schema.ts`, ditambah sanitasi lapis kedua `sanitizeCellForSheet()` (`apps-script/src/core/schema.ts`) pada seluruh penulisan sel teks pengguna di `sheets.ts`.
     - Menegakkan pra-kondisi atomik di dalam `withScriptLock` pada `sheets.ts` (`allowedStatuses` / `CONFLICT_STATUS`, `uniqueCustomSlug` / `CONFLICT_SLUG`, `maxPhotos` / `QUOTA_EXCEEDED`, serta verifikasi `current.status === "awaiting_payment"` pada `recordPaymentProofAndSubmitReview`), dengan rollback otomatis `Drive.Files.remove` bila gagal setelah unggah Drive.
4. **Kompresi Klien `browser-image-compression` Tanpa Web Worker CDN (`useWebWorker: false`)**
   - **Konteks:** Paket npm `browser-image-compression@2.0.2` menyertakan string fallback internal `libURL` menuju `cdn.jsdelivr.net` yang hanya dieksekusi bila `useWebWorker: true`.
   - **Keputusan:** `lib/image.ts` selalu memanggil `imageCompression(..., { useWebWorker: false, maxWidthOrHeight: 1600, maxSizeMB: 0.35 | 0.6 })` sehingga kompresi berjalan 100% di main thread dengan 0 permintaan eksternal, stabil di WhatsApp in-app browser, dan patuh CSP ketat `script-src 'self'`.
5. **Kebijakan Turnstile Opsional vs CSP Ketat & Auto-Create Draf**
   - **Konteks:** `AGENTS.md` melarang memuat script dari CDN dan `public/_headers` mengunci `script-src 'self' 'unsafe-inline'`.
   - **Keputusan:** Backend `turnstile.ts` memverifikasi token secara fail-closed **hanya jika** Script Property `TURNSTILE_SECRET` terpasang; selama belum dipasang pada Fase 2, `createOrder` dilindungi honeypot ganda (`honeypot` & `website`) dan rate limit global `20/jam`. **Penting untuk pemilik:** jangan mengisi `TURNSTILE_SECRET` di Apps Script sebelum widget Turnstile frontend + whitelist CSP `https://challenges.cloudflare.com` (dan penundaan `createOrder` hingga interaksi pertama pembeli) dipasang pada tahap pra-rilis / Fase 5.
6. **Penanganan Tautan Rewrite Cloudflare Pages (`<a>` vs `<Link>`) & Fallback `qrisUrl`**
   - **Keputusan:** Seluruh tautan menuju rute rewrite dinamis (`/kelola/*`, `/preview/*`, `/lacak/*`) menggunakan tag `<a href=...>` (termasuk `Watermark.tsx`, `/pesan/sukses`, `/kelola`, `/preview`, `/lacak`) agar tidak gagal mengambil payload RSC `.txt` yang tidak ada pada `output: 'export'`. Gambar `qrisUrl` di `/kelola` menangani `onError` untuk fallback ramah bila nilai Settings masih placeholder atau diblokir CSP `img-src`.
7. **Penguatan Clickjacking di `public/_headers`**
   - **Keputusan:** Menambahkan `X-Frame-Options: DENY` serta `frame-ancestors 'none'; object-src 'none'` pada CSP di `public/_headers`, serta `X-Robots-Tag: noindex, nofollow` pada `/pesan` dan `/pesan/*`.

### Ringkasan Verifikasi Lokal & Uji Live Fase 2 (`@9` & Cloudflare Pages `fase-2`)

- **Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):** `npm run test` **15 file / 233 tes LULUS** (termasuk helper editor `cleanupLiveTestOrders`), `npm run typecheck` bersih, `npm run build` menghasilkan `dist/Code.js` + `dist/appsscript.json`.
- **Frontend (`$HOME/.cache/temu_gift-exec`):** `npm run lint` 0 error/warning, `npx tsc --noEmit` 0 error, `npm run test` **6 file / 68 tes LULUS**, `next build --webpack` (`@next/swc-wasm-nodejs`) dengan `NEXT_PUBLIC_API_URL` mengarah ke `@9` menghasilkan **10/10 rute statis LULUS** (`out/pesan/sukses.html` & `out/pesan/birthday-story.html` keduanya ada tanpa konflik; 0 Google Fonts CDN; 0 GSAP; 0 `dangerouslySetInnerHTML`).

Lingkungan uji live (1 Desember 2026):
- **Backend API:** Google Apps Script Web App deployment **`@9`** (`AKfycbyuFIYLDCR79NXDebQ8ghODXKYHnKh0G7QEs7tkPDgEZXJGNEcR5F36AKY4sL46MTKIhg`, commit `58ee1b9`)
- **Frontend Preview:** `https://fase-2.temu-waktu-gift-spike.pages.dev` (`https://2645654e.temu-waktu-gift-spike.pages.dev`, Cloudflare Pages, branch `fase-2`)

| Uji Live | Hasil | Bukti & Angka Terukur |
|---|---|---|
| **`GET ?action=ping` & `POST ping`** | **LULUS** | `GET`: `3143 ms`, `phase: 2, serverMs: 0`. `POST`: `1571 ms`, `phase: 2, serverMs: 2`. |
| **Regresi Fase 1 (`getPublicConfig` & `getGift`)** | **LULUS** | `getPublicConfig`: `2949 ms`, `priceIdr: 35000`; `demo-sari-bimo`: `4097 ms` (`locked: false`); `demo-sari-kunci`: `3243 ms` (`locked: true`, 0 bocor). |
| **`createOrder` (honeypot vs valid)** | **LULUS** | Honeypot `website`: `3771 ms`, ditolak `INVALID_INPUT`. Valid: `4586 ms`, `orderCode: TW-EX88RM6K`, `status: "draft"`, `draftExpiresAt` +7 hari (`2026-12-08`). |
| **`getOrder` (token salah / kode demo / valid)** | **LULUS** | Token salah: `3291 ms`, `FORBIDDEN`. `TW-DEMO0001`: `1966 ms`, `INVALID_INPUT`. Token valid: `1978 ms`, `status: "draft", canEdit: true` (0 hash bocor). |
| **`checkSlugAvailability` (demo & baru)** | **LULUS** | `demo-sari-bimo`: `2977 ms`, `available: false`. `uji-fase2-ex88`: `3884 ms`, `available: true`. |
| **`saveOrder` (formula injection, draf, kosongkan slug)** | **LULUS** | `buyerName: "=Gifts!D2"`: `3102 ms`, `INVALID_INPUT`. Simpan draf + slug + sandi: `3934 ms`, `hasPassword: true`. Kosongkan `customSlug: ""`: `4893 ms`, `customSlug: ""`. |
| **`uploadPhoto` (magic bytes palsu vs PNG + thumbnail)** | **LULUS** | SVG diklaim `image/jpeg`: `3995 ms`, `INVALID_INPUT`. PNG valid: `11672 ms`, `assetId: ast_kghet5h3ru3c`, `drive.google.com/thumbnail?id=...&sz=w1600` mengembalikan `HTTP 200`. |
| **`getPreview` & `deletePhoto`** | **LULUS** | `getPreview`: `2660 ms`, `photoCount: 1` + `photoUrls` utuh. `deletePhoto`: `4507 ms`, `deleted: true` (foto uji dihapus permanen via `Drive.Files.remove`). |
| **`submitOrder` (tanpa syarat vs setuju)** | **LULUS** | `acceptedTerms: false`: `2121 ms`, `INVALID_INPUT`. `acceptedTerms: true`: `3943 ms`, `status: "awaiting_payment"`. |
| **`saveOrder` ketat saat `awaiting_payment`** | **LULUS** | Mengosongkan `recipient.name`: `2549 ms`, ditolak `INVALID_INPUT`. |
| **`uploadPaymentProof` & penguncian pasca-`in_review`** | **LULUS** | Magic bytes palsu: `2861 ms`, `INVALID_INPUT`. PNG valid: `10664 ms`, `status: "in_review"` (tanpa mengembalikan `driveFileId`). `getOrder` pasca-`in_review`: `3783 ms`, `canEdit: false, hasPaymentProof: true`. `saveOrder`: `2318 ms`, `FORBIDDEN`. |
| **`track` (`TW-EX88RM6K` & `TW-DEMO0001`)** | **LULUS (0 BOCOR)** | `TW-EX88RM6K`: `2639 ms`, hanya mengembalikan status & cap waktu (`0` konten/PII/slug/`publicId`/`rejectReason`). `TW-DEMO0001`: `1557 ms`, `INVALID_INPUT`. |
| **Pembersihan data uji (`TW-EX88RM6K`)** | **PARSIAL** | Foto uji (`ast_kghet5h3ru3c`) terhapus permanen via `deletePhoto`. Eksekusi jarak jauh `clasp run cleanupLiveTestOrders` gagal dengan `Error code NOT_FOUND` (proyek Apps Script standar belum terhubung Standard GCP Project untuk Execution API), sehingga 1 baris `TW-EX88RM6K` (`in_review`) + 1 berkas PNG uji 68-byte di folder privat `payment-proofs/` tersisa dan siap dibersihkan 1 klik lewat editor Apps Script: `cleanupLiveTestOrders(["TW-EX88RM6K"])`. |
| **Cloudflare Pages Preview (`fase-2`)** | **LULUS (`HTTP/2 200`)** | `/`, `/demo/birthday-story`, `/pesan/birthday-story`, `/pesan/sukses`, `/kelola/TW-TEST2345`, `/preview/TW-TEST2345`, `/lacak/TW-TEST2345`, dan `/g/demo-sari-bimo` seluruhnya mengembalikan `HTTP/2 200`, `x-frame-options: DENY`, CSP `frame-ancestors 'none'; object-src 'none'`, serta `x-robots-tag: noindex, nofollow` pada seluruh rute privat. |

---

## Fase 3 — Keputusan Teknis & Hasil Verifikasi Lokal (2 Desember 2026)

1. **Penguatan Rate Limit Atomik & Urutan Kunci (`[MED-1]`)**
   - **Konteks:** `CacheService` tidak menyediakan operasi increment atomik bawaan, sementara `LockService` bersifat per-script sehingga kunci bersarang (`withLock` di dalam `withScriptLock`) dapat melepas lock lebih awal.
   - **Keputusan:** `createGasCacheStore()` di `apps-script/src/Code.ts` mengekspos `withLock(fn)` memakai `LockService.getScriptLock()` (timeout 3 detik) secara berurutan **sebelum** panggilan `sheets.ts` `withScriptLock` (tidak pernah bersarang). `recordOrderAuthFailure` menggunakan `atomic: true` untuk `order_auth_fail:<orderCode>` dan `order_auth_fail:global` dan ikut dipanggil saat `findOrderByCode` mengembalikan `null` pada jalur token pembeli; `handleView`, `handleSaveOrder`, dan `handleReport` (beserta `sanitizeCacheSegment`) menerapkan pembatasan laju atomik sebelum masuk ke repositori Sheets.
   - **Penundaan `[MED-2]`:** Penambahan widget Turnstile + penundaan `createOrder` tetap ditunda ke Fase 5 sesuai batas lingkup Fase 3.
2. **Keamanan Drive Guard & Rekonsiliasi Yatim Non-Destruktif**
   - **Keputusan:** `removeFilePermanently` di `apps-script/src/drive.ts` menjaga `typeof Drive === "undefined"`, seluruh pencarian folder/inventaris menapis `!candidate.isTrashed()`, dan `getProtectedDriveFolderIds` + `reconcileOrphanDriveFilesCore` tidak pernah menargetkan folder root `Temu Waktu Gift`, `DRIVE_ROOT_FOLDER_ID`, `orders`, atau `payment-proofs` untuk dihapus (serta melindungi folder induk `order_folder` yang masih dirujuk order aktif atau memiliki foto anak yang masih bertahan/gagal terhapus).
3. **`onOpen()` Murni UI (`apps-script/src/admin.ts`)**
   - **Keputusan:** `onOpen()` hanya membangun menu **"Temu Waktu"** lewat `SpreadsheetApp.getUi()` tanpa menyentuh `PropertiesService`, `DriveApp`, `Session`, maupun `LockService` (terverifikasi lewat unit test dengan objek global tersebut dihapus), sehingga simple trigger aman sebelum otorisasi menu manual pertama kali.
4. **Tanda Tangan Admin (`?a=`), `SITE_URL`, dan Tautan Bukti Bayar Privat (`RichTextValue`)**
   - **Keputusan:** `ADMIN_SECRET` wajib minimal 16 karakter (`MIN_ADMIN_SECRET_LENGTH = 16`, tanpa fallback hardcoded) dengan verifikasi `timingSafeEqual` pada `HMAC-SHA256(ADMIN_SECRET, orderCode)`. `normalizeSiteBaseUrl` hanya mengizinkan skema `https://` / `http://`. Kolom `payment_proof_file_id` ditulis ulang sebagai `RichTextValue` tautan Drive privat (`https://drive.google.com/file/d/.../view`) di dalam `withScriptLock` segera setelah `setValues`. Di frontend (`/kelola` & `/preview`), `?a=` mengaktifkan `DynamicForm mode="admin"` yang melewati validasi bidang `privasi-kirim` dan syarat pembeli, sementara `?a=` ditolak `FORBIDDEN` pada `submitOrder` dan `uploadPaymentProof`.
5. **Cron Harian Idempoten & Pelaporan Publik (`report`)**
   - **Keputusan:** `runDailyMaintenance` (`apps-script/src/cron.ts` + `core/cron-logic.ts`) menjalankan 3 langkah FR-F1 per batch (`batchLimit = 50`) dengan batas aman waktu eksekusi `< 5 menit` (`270_000 ms`) serta helper idempoten `installOrCheckDailyCronTrigger`. Tab `Reports` diisi melalui `action: "report"` dengan 6 kategori alasan, validasi awalan formula, honeypot ganda, rate limit atomik per-gift & global, dan tombol kecil `"Laporkan"` (`ReportDialog.tsx`) pada `/g` setelah terbuka (menggunakan deteksi crawler mesin pencari yang tidak memblokir preview WhatsApp).

### Ringkasan Verifikasi Lokal, Audit, Review & Arsitektur Fase 3 (Commit `06bb6db`)

- **Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):**
  - `npm run test`: **19 file / 325 tes LULUS** (termasuk `admin-actions`, `cron-logic`, `reconcile`, `report-handler`, `tokens`, `order-handlers`, `handlers`, `services`).
  - `npm run typecheck` (`tsc --noEmit`): **LULUS (0 error)**.
  - `npm run build` (`node build.mjs`): **LULUS** -> `dist/Code.js` (18 fungsi global terekspor) + `dist/appsscript.json`.
- **Frontend (`$HOME/.cache/temu_gift-exec`):**
  - `npm run lint` (`eslint`): **LULUS (0 error / 0 warning)**.
  - `npx tsc --noEmit`: **LULUS (0 error)**.
  - `npm run test`: **8 file / 78 tes LULUS** (termasuk `gas-api.test.ts` & `report-reasons.test.ts`).
  - `NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack`: **LULUS (10/10 rute statis)**.
  - Invarian `out/` & sumber: `0` `ADMIN_SECRET`, `0` `HMAC_SECRET`, `0` Google Fonts CDN, `0` `gsap`, `0` `dangerouslySetInnerHTML`.
- **Code Review (`master..06bb6db`):**
  - Whole-branch review (`master..cd49817`) + scoped re-review fix wave (`cd49817..06bb6db`): **Approved / Ready to merge: Yes** (0 Critical, 0 Important).
- **Audit Keamanan Read-Only (`docs/ANTIGRAVITY_PROMPTS.md` §D):**
  - **0 Critical, 0 High**; 1 temuan Medium yang dapat ditindaklanjuti (**`[MED-1]`** — throttling gagal otorisasi saat probing `orderCode` tidak dikenal + `atomic: true` pada `recordOrderAuthFailure`) **telah ditutup pada `06bb6db`**; `[MED-2]` tetap ditunda ke Fase 5; 4 temuan **Low** (`LOW-1`..`LOW-4`) dicatat di `docs/handoff/fase-3.md`.
- **Checkpoint Arsitektur (`improve-codebase-architecture`):**
  - Laporan visual sementara dibuat di `/data/user/0/com.agy/files/usr/tmp/architecture-review-fase3.html`.
  - 4 kandidat pendalaman diidentifikasi: (1) **Strong [Top Recommendation]:** *Persistence & Batch-Mutation Seam* (`sheets.ts` / `AdminRepository` / `OrderRepository`), (2) **Strong:** *Frontend Order Session, Credential & Mode Seam* (`kelola`, `preview`, `OrderWizardClient`, `DynamicForm`), (3) **Worth exploring:** *Apps Script Request Guard, Auth & Action Dispatch* (`Code.ts`, `order-handlers.ts`, `report-handler.ts`), (4) **Speculative:** *Shared Pure Domain Validation Seam* (`apps-script/src/core/` vs `lib/`).
- **Deploy Live & Uji End-to-End Fase 3 (`@10` & Cloudflare Pages `fase-3`, 2–3 Desember 2026):** **LULUS**.
  - **Backend API:** Google Apps Script Web App deployment **`@10`** (`AKfycbykjUUhl5fwo8a6n2b5xt7AbE2_U4bxRo1ezlja9BnhnsPCL7zgpq2jodr-WYI6mlok8g` — *Fase 3 - Admin, Cron, Rekonsiliasi & Report*).
  - **Frontend Preview:** `https://fase-3.temu-waktu-gift-spike.pages.dev` (`https://641c188f.temu-waktu-gift-spike.pages.dev`, Cloudflare Pages, `--branch fase-3`), dibangun dari `06bb6db` dengan `NEXT_PUBLIC_API_URL` mengarah ke `@10` (`4` kecocokan ID deployment di `out/`, `0` rahasia/CDN/`gsap`).

| Uji Live | Hasil | Bukti & Catatan Terukur |
|---|---|---|
| **`GET/POST ping`, `getPublicConfig`, `track TW-U8DX3NE4` (`@10`)** | **LULUS** | `GET ping`: `1.69s` (`phase: 3`); `POST ping`: `2.53s` (`phase: 3`); `getPublicConfig`: `3.86s` (`priceIdr: 35000`, `termsVersion: "v1"`, 3 template); `track TW-U8DX3NE4`: `2.65s` (terkonfirmasi `status: "in_review"` sebelum persetujuan admin). |
| **Cloudflare Pages Preview (`fase-3`)** | **LULUS (`HTTP/2 200`)** | `/`, `/kelola/TW-U8DX3NE4`, `/preview/TW-U8DX3NE4`, `/lacak/TW-U8DX3NE4`, dan `/g/demo-sari-bimo` mengembalikan `HTTP/2 200`, `x-frame-options: DENY`, CSP `frame-ancestors 'none'; object-src 'none'`, dan `x-robots-tag: noindex, nofollow` pada rute privat. |
| **Menu Google Sheet & Aksi Order (`TW-U8DX3NE4` & uji lain)** | **LULUS (Uji Pemilik)** | Pemilik memverifikasi `Buat kode pengujian`, `Setujui order terpilih` (`TW-U8DX3NE4`), `Perpanjang order terpilih` (+30 hari), `Tolak order terpilih`, `Hapus permanen order terpilih` (`TW-EX88RM6K` beserta file bukti bayarnya di Drive), dan kelengkapan catatan di tab `Audit`. |
| **Mode Admin `?a=` & Tombol `Laporkan`** | **LULUS (Uji Pemilik)** | `?a=` bekerja di `/preview` dan `/kelola` mode admin; fitur `Report` pada `/g` -> `Tangguhkan / Aktifkan kembali` dari tab `Reports` -> aktifkan kembali berfungsi penuh di Sheet, Drive, dan browser. |
| **Trigger Cron Harian & Rekonsiliasi Drive** | **LULUS (Uji Pemilik)** | `Pasang/Periksa Trigger Cron Harian` terverifikasi idempoten; `Rekonsiliasi File Drive Yatim` melaporkan `0` file/folder yatim setelah pembersihan `TW-EX88RM6K`. |

---

## Fase 4 — Keputusan Teknis & Hasil Verifikasi Lokal (3 Desember 2026)

1. **Validasi Multi-Template Lintas Lapisan (`anniversary` & `greeting-lite`)**
   - **Konteks:** Fase 4 menambahkan template `anniversary` (maks 12 foto, 8 bagian termasuk `timeline` 3–8 momen dan `interactive` + `preClosing` opsional) dan `greeting-lite` (maks 4 foto, `occasion`, `message` 1–900 karakter).
   - **Keputusan:** `ORDERABLE_TEMPLATE_IDS` di `apps-script/src/core/order-validation.ts` dan `TEMPLATE_IDS` / `TEMPLATES` di `templates/` mempromosikan ketiga template (`birthday-story`, `anniversary`, `greeting-lite`). Batas foto per template ditegakkan di klien (`PhotoUploader.tsx` via `template.maxPhotos`), skema Zod frontend (`templates/anniversary/schema.ts`, `templates/greeting-lite/schema.ts`, `lib/order-schema.ts`), dan server Apps Script (`apps-script/src/core/media.ts`, `order-validation.ts`, `order-handlers.ts`, serta atomik di dalam `withScriptLock` pada `sheets.ts`).
2. **Paritas Sinkronisasi `photoIndex` saat Hapus Foto (`syncContentAfterPhotoChange` vs `handleDeletePhoto`)**
   - **Keputusan:** Penghapusan foto di `lib/template-form-adapter.ts` (`syncContentAfterPhotoChange`) dan `apps-script/src/core/order-handlers.ts` (`handleDeletePhoto`) memakai aturan pergeseran indeks yang identik: selain memperbarui `polaroidPhotoIndex` untuk `birthday-story`, keduanya menggeser atau membersihkan `timeline.items[].photoIndex` untuk `anniversary` ketika foto dihapus (termasuk penjagaan `deletedIndex >= 0`).
3. **Isolasi Chunk GSAP di `anniversary` Menggunakan Client Wrapper `next/dynamic`**
   - **Konteks:** Next.js 16 melarang `next/dynamic(..., { ssr: false })` langsung di modul yang diimpor Server Component (`/demo/[templateId]` dan `/pesan/[templateId]`), namun bundle `birthday-story` dan `greeting-lite` tidak boleh memuat GSAP.
   - **Keputusan:** `templates/anniversary/scroll-motion.ts` memuat `gsap` dan `gsap/ScrollTrigger` hanya lewat `import(...)` dinamis dengan cleanup `ctx.revert()` dan bypass total saat `prefers-reduced-motion` aktif. Komponen UI dibungkus melalui `"use client"` `templates/anniversary/scenes/AnniversaryScrollLoader.tsx` yang memanggil `next/dynamic(() => import("./AnniversaryScrollExperience"), { ssr: false })` (sesuai `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`).
4. **Tombol Penghindar Aksesibel & `greeting-lite` Tanpa Konfeti untuk `maaf`**
   - **Keputusan:** `InteractiveSection` (`templates/anniversary/scenes/InteractiveSection.tsx`) mengisolasi tombol **"Tidak"** di arena sudut aman tersendiri (`min-h-[112px]`) di bawah tombol **"Ya"** yang stabil; perpindahan hanya dipicu hover `pointerType === "mouse"` atau ketukan touch/keyboard hingga maksimal 5 kali (lalu menetap ramah dan mengumumkan status via `aria-live="polite"`), sementara saat `prefers-reduced-motion` aktif posisi tidak berpindah. `GallerySection` menyediakan lightbox dengan focus trap `Tab`/`Shift+Tab`, navigasi `Escape`/`ArrowLeft`/`ArrowRight`, serta pemulihan fokus. Di `greeting-lite`, `OCCASION_META` memastikan `maaf`, `terima_kasih`, dan `custom` berjalan dengan `allowConfetti: false`.
5. **Pustaka Musik, Aset Fiktif CC0/Orisinal, & Harmoni `DESIGN.md`**
   - **Keputusan:** Dua berkas MP3 instrumental orisinal CC0 buatan lokal (`public/music/hangat-senja.mp3` dan `public/music/langkah-manis.mp3`) serta enam ilustrasi SVG orisinal (`public/demo/anniversary-*.svg`, `public/demo/greeting-*.svg`) ditambahkan dan dicatat atribusinya di `docs/ASSETS.md`. `apps-script/src/sheets.ts` menambahkan `seedDefaultMusicTracks()` yang idempoten dan dibundel oleh `build.mjs` (`phase: 4`). `MusicPicker` memakai `<audio preload="none">` untuk pratinjau play/stop klik pengguna. `components/gift/GiftPrimitives.tsx` menyatukan 5 primitif lintas 3 template di bawah 5 preset `TEMPLATES.md` §4 yang terdokumentasi di `DESIGN.md`.

6. **Auto-Start Musik Latar Mode `library` pada Interaksi Pertama (Hasil Uji HP Fase 4, 4 Desember 2026)**
   - **Konteks:** Dari uji manual di HP, mengetuk tombol pembuka cerita (`Mulai Cerita` pada `AnniversaryScrollExperience` maupun ketukan pertama `handleNext` pada `SceneRunner` untuk `birthday-story`/`greeting-lite`) sudah merupakan gesture eksplisit pengguna, namun musik mode `library` belum langsung mulai berputar sampai pengguna mengetuk pil `"Putar Musik"` di pojok kanan bawah.
   - **Keputusan:** `components/gift/MusicPlayer.tsx` mengekspor helper sinkron `requestStartGiftMusic()` (event `GIFT_MUSIC_START_EVENT`) dan fungsi murni `triggerLibraryMusicAutoStart()`. Pemanggilan terjadi **langsung secara sinkron di dalam call-stack handler klik pengguna** (`AnniversaryScrollExperience.tsx` `handleStartStory` dan `SceneRunner.tsx` `handleNext` hanya saat `!hasInteractedRef.current`) agar kompatibel penuh dengan kebijakan autoplay iOS Safari/mobile. Auto-start hanya dicoba **satu kali** (ditandai `hasAutoStartAttempted`/`hasUserControlled` sehingga jeda manual tidak dinyalakan ulang oleh scene berikutnya), gagal dengan tenang bila ditolak kebijakan browser (`isAutoStarting` menekan status error agar tombol `"Putar Musik"` tetap bersih siap diklik), dan **tidak** berlaku untuk mode `embed` (Spotify/YouTube tetap manual).

### Ringkasan Verifikasi Lokal, Isolasi GSAP & Code Review Fase 4 (`3954f2c` + Auto-Start Musik)

- **Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):**
  - `npm run test`: **19 file / 347 tes LULUS**.
  - `npm run typecheck` (`tsc --noEmit`): **LULUS (0 error)**.
  - `npm run build` (`node build.mjs`): **LULUS** -> `dist/Code.js` + `dist/appsscript.json`.
- **Frontend (`$HOME/.cache/temu_gift-exec`):**
  - `npm run lint` (`eslint`): **LULUS (0 error)**.
  - `npx tsc --noEmit`: **LULUS (0 error)**.
  - `npm run test`: **12 file / 117 tes LULUS** (termasuk `music-player-autostart`, `anniversary-schema`, `greeting-lite-schema`, `order-schema`, `template-form-adapter`, `template-registry`).
  - `NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack`: **LULUS (14/14 rute statis)** (`/`, `/_not-found`, `/demo/{birthday-story,anniversary,greeting-lite}`, `/pesan/{birthday-story,anniversary,greeting-lite,sukses}`, `/g`, `/preview`, `/kelola`, `/lacak`).
- **Bukti Isolasi Chunk GSAP & Sanitasi (`out/`):**
  - Keempat chunk GSAP/ScrollTrigger yang dihasilkan (`18.13da9d40760a09c0.js`, `422.05c25bc133eedbd6.js`, `911.3f3c12bdca9e18cf.js`, `c15bf2b0.2b185887a6abf7ca.js`) seluruhnya dimuat secara asinkron/dinamis.
  - Tidak ada satu pun `<script src=...>` maupun teks inline GSAP pada `out/demo/birthday-story.html`, `out/demo/greeting-lite.html`, `out/pesan/birthday-story.html`, dan `out/pesan/greeting-lite.html` (`loadedGsapChunks=[]`, `inlineGsapMention=false`), dan impor statis `gsap` di kode sumber berjumlah **0**.
  - Invarian sanitasi: `0` CDN pada kode sumber (`app/`, `components/`, `templates/`, `lib/`), `0` `dangerouslySetInnerHTML`, `0` rahasia (`ADMIN_SECRET`, `HMAC_SECRET`, `TURNSTILE_SECRET`) di `out/`, dan `0` `@next/swc-wasm-nodejs` di `package.json` root (string internal `cdn.jsdelivr.net` di dalam paket npm `browser-image-compression` tidak pernah dipanggil karena `lib/image.ts` menetapkan `useWebWorker: false`).
- **Code Review Cabang (`5aae807..3954f2c`):**
  - Whole-branch review: **Approved / Ready to finalize Fase 4** (0 Critical, 0 Important; 7 temuan Minor non-blocking dicatat untuk kebersihan pasca-fase).
- **Deploy Live & Uji Smoke Test Fase 4 (`@11` & Cloudflare Pages `fase-4`, 3–4 Desember 2026):** **LULUS**.
  - **Backend API:** Google Apps Script Web App deployment **`@11`** (`AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa` — *Fase 4 - Template Anniversary, Greeting Lite, Tema/Motion & Musik*).
  - **Frontend Preview:** `https://fase-4.temu-waktu-gift-spike.pages.dev` (`https://589f62b3.temu-waktu-gift-spike.pages.dev`, Cloudflare Pages, `--branch fase-4`; deploy awal sebelum perbaikan auto-start: `9fe72cbf`), dibangun ulang dengan `NEXT_PUBLIC_API_URL` mengarah ke `@11` (`4` kecocokan ID `@11` di `out/`, `0` ID `@10`, `0` rahasia, isolasi chunk GSAP tetap lulus).
  - **Belum Dijalankan (Uji Pemilik):** Pemanggilan `seedDefaultMusicTracks()` di Apps Script Editor untuk mengisi 2 lagu default ke tab `Music`, serta uji ulang langsung di HP nyata untuk memverifikasi auto-start musik mode `library` bersama 5 preset × 3 motion style.

| Uji Live | Hasil | Bukti & Catatan Terukur |
|---|---|---|
| **`GET/POST ping` & `getPublicConfig` (`@11`)** | **LULUS** | `GET ping`: `2.072s` (`HTTP 200`, `phase: 4`); `POST ping`: `2.523s` (`HTTP 200`, `phase: 4`); `getPublicConfig`: `2.102s` (`HTTP 200`, `priceIdr: 35000`, `termsVersion: "v1"`, 3 template `birthday-story`, `anniversary`, `greeting-lite`, `musicTracks: []` sebelum `seedDefaultMusicTracks()`). |
| **Cloudflare Pages Preview (`fase-4`, `589f62b3`)** | **LULUS (`HTTP/2 200`)** | `/demo/anniversary`, `/demo/greeting-lite`, `/demo/birthday-story`, `/music/hangat-senja.mp3` (`audio/mpeg`) mengembalikan `HTTP/2 200` dengan `x-frame-options: DENY`, CSP `frame-ancestors 'none'; object-src 'none'` (serta pada `9fe72cbf`: `/`, `/pesan/anniversary`, `/pesan/greeting-lite`, `/music/langkah-manis.mp3`, `/g/demo-sari-bimo` seluruhnya `HTTP/2 200` + `x-robots-tag: noindex, nofollow`). |


---

## Fase 5 — Keputusan Teknis, Uji Beban, & Sanitasi Pra-Rilis (6 Desember 2026)

### Keputusan Teknis Baru (Fase 5)

1. **Penutupan `[MED-2]` — Penundaan `createOrder` & Widget Cloudflare Turnstile Opsional**
   - **Konteks:** Audit Keamanan Fase 2/3 menandai `[MED-2]` karena `OrderWizardClient.tsx` sebelumnya langsung memanggil `createOrder` saat mount halaman `/pesan/[templateId]`, sehingga kunjungan pasif atau bot dapat membuat baris baru di Google Sheets dan menghabiskan batas laju global (`20/jam`).
   - **Keputusan:**
     - Memisahkan orkestrasi awal order ke modul murni teruji TDD `lib/order-bootstrap.ts` (`bootstrapOrderWizardInitial`, `startNewOrderSession`, `createBrowserOrderDraftStorage`) yang memisahkan pemulihan draf tersimpan dari pembuatan order baru. Kunjungan pasif, reload, retry error draf, maupun pembersihan draf kedaluwarsa tidak pernah memanggil `createOrder`; `createOrder` hanya dipanggil saat pembeli secara sadar menekan tombol `"Mulai Susun Gift"` (atau `"Ya, Buat Draf Baru"` pada panel konfirmasi reset).
     - Menambahkan helper murni `lib/turnstile.ts` dan komponen klien `components/order/TurnstileWidget.tsx` untuk `OrderWizardClient.tsx` dan `ReportDialog.tsx`. Apabila `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong, `TurnstileWidget` mengembalikan `null` sebelum efek pemuatan skrip berjalan (**0** skrip eksternal dimuat ke DOM/HTML). Apabila terisi, hanya skrip resmi `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` yang dimuat secara singleton di klien.
     - **Sinkronisasi konfigurasi wajib:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (frontend build env) dan Script Property `TURNSTILE_SECRET` (Apps Script) harus selalu sinkron (keduanya kosong atau keduanya terisi). Backend Apps Script `@11` (`apps-script/src/turnstile.ts`, `handleCreateOrder`, `handleReport`) sudah mendukung verifikasi fail-closed saat `TURNSTILE_SECRET` terpasang dan bypass saat kosong.

2. **Penyesuaian / Pengecualian Resmi CSP di `public/_headers` untuk Cloudflare Turnstile**
   - **Konteks:** `AGENTS.md` melarang skrip/CSS/font dari CDN, namun `docs/PRD.md §6`, `docs/ARCHITECTURE.md §2 & §10`, dan ruang lingkup Fase 5 mewajibkan dukungan anti-bot resmi Cloudflare Turnstile opsional.
   - **Keputusan (penyimpangan terdokumentasi):** `public/_headers` menambahkan **hanya** origin resmi `https://challenges.cloudflare.com` pada direktif `script-src` dan `frame-src` di `Content-Security-Policy` (`script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com`; `frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://challenges.cloudflare.com`). Tidak ada CDN font, CSS, maupun pustaka lain yang diizinkan; seluruh header `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `frame-ancestors 'none'`, `object-src 'none'`, serta `X-Robots-Tag: noindex, nofollow` pada `/g`, `/preview`, `/kelola`, `/lacak`, dan `/pesan` (beserta `/*`) tetap dipertahankan.

3. **Metadata Marketing Statis, Server Components, `robots.ts` / `sitemap.ts`, `not-found.tsx`, & OG PNG `1200×630`**
   - **Keputusan (merujuk `node_modules/next/dist/docs/` Next.js 16.4.6):**
     - `app/robots.ts` dan `app/sitemap.ts` mengekspor `export const dynamic = "force-static"` agar kompatibel dengan `output: 'export'`. `robots.txt` melarang `/g`, `/preview`, `/kelola`, `/lacak`, dan `/pesan` (termasuk sufiks `/`); `sitemap.xml` hanya mendaftarkan 6 rute marketing publik (`/`, `/demo/birthday-story`, `/demo/anniversary`, `/demo/greeting-lite`, `/syarat`, `/privasi`).
     - `app/page.tsx`, `app/syarat/page.tsx`, `app/privasi/page.tsx`, dan `components/marketing/LegalDocumentLayout.tsx` dipertahankan sebagai **Server Component** (mengekspor `metadata` dengan `robots: { index: true, follow: true }`), sedangkan state dinamis `getPublicConfig` (`PublicConfigProvider`), navigasi mobile (`SiteHeader`), harga dinamis (`LandingPricingSection`), dan footer (`SiteFooter`) dipisah ke komponen `"use client"` tanpa harga permanen hardcoded.
     - `app/not-found.tsx` ditulis sebagai **pure Server Component** (tanpa `"use client"` dan tanpa `ThemeProvider` klien; menyuntikkan CSS variables preset `rose` langsung dari `resolveTheme`) agar tidak membebani ukuran JS rute lain.
     - Gambar OG statis generik `public/og/og-default.png` (`1200×630` PNG, `50.891` bytes, palet `rose`, 0 data/foto pribadi) dipasang pada `app/layout.tsx`, `app/g/layout.tsx`, `app/page.tsx`, `app/demo/[templateId]/page.tsx`, `app/syarat/page.tsx`, dan `app/privasi/page.tsx` serta dicatat di `docs/ASSETS.md`.

### Hasil Uji Beban Apps Script `@11` (6 Desember 2026)

Target: Deployment Web App Apps Script **`@11`** (`https://script.google.com/macros/s/AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa/exec`), panggilan `POST Content-Type: text/plain;charset=utf-8` dengan `action: "getGift"` bersamaan (`Promise.all`), jeda 5 detik antar skenario.

| Skenario | Konkurensi | Total Wall (ms) | Sukses (`ok: true`) | Gagal / Error | Distribusi HTTP | Distribusi Respons | Min (ms) | p50 (ms) | p95 (ms) | Max (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| **Skenario A** (`demo-sari-bimo`) | `30` | `5.243` | `30 / 30` | `0` | `200`: `30` | `OK_UNLOCKED`: `30` | `4.360` | `4.455` | `4.802` | `4.859` |
| **Skenario B** (`demo-sari-bimo` + `demo-sari-kunci`, 25/25) | `50` | `3.843` | `50 / 50` | `0` | `200`: `50` | `OK_UNLOCKED`: `25`, `OK_LOCKED`: `25` | `2.436` | `2.804` | `3.621` | `3.828` |

**Evaluasi & Catatan Jujur untuk Go/No-Go Rilis:**
- **Hasil empiris:** Seluruh `80/80` permintaan (`30` lalu `50` bersamaan) sukses (`HTTP 200`, `0` error `429`, `0` `SERVER_BUSY`, `0` halaman error HTML GAS), dengan latensi p50 hangat `2,80 detik` dan p95 `3,62–4,80 detik` (sesuai kisaran layar pembuka `GiftLoadingScreen` di `/g`).
- **Catatan batas platform:** Dokumentasi resmi Google Apps Script tetap menetapkan batas **30 eksekusi simultan per pengguna** pada akun biasa; pada Skenario B (`50` panggilan bersamaan), sebagian kecil permintaan selesai cukup cepat/tersebar oleh koneksi jaringan sehingga tidak memicu penolakan kuota saat uji. Lonjakan baca ekstrem yang benar-benar menumpuk `> 30` eksekusi serentak di detik yang sama tetap berpotensi memicu error kuota GAS — apabila trafik rilis mulai melampaui batas ini atau latensi p95 rutin `> 5 detik`, ikuti jalur migrasi backend di `docs/ARCHITECTURE.md §12` (Cloudflare D1 + R2 atau Supabase) melalui lapisan `GiftApi` tanpa mengubah UI.

### Ringkasan Verifikasi Akhir, Bundel/GSAP, Sanitasi (§D), & Arsitektur (`da90570`)

- **Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):** `npm run test` **19 file / 347 tes LULUS**; `npm run typecheck` **0 error**; `npm run build` **LULUS** (`dist/Code.js` + `dist/appsscript.json`).
- **Frontend (`$HOME/.cache/temu_gift-exec`):** `npm run lint` **0 error**; `npx tsc --noEmit` **0 error**; `npm run test` **16 file / 153 tes LULUS**; `NEXT_TEST_WASM_DIR=... npx next build --webpack` **LULUS (18/18 rute statis)** termasuk `/`, `/_not-found` (`out/404.html`), `/syarat`, `/privasi`, `/robots.txt`, `/sitemap.xml`, `/demo/*`, `/pesan/*`, `/g`, `/preview`, `/kelola`, `/lacak`.
- **Ukuran Bundel & Isolasi GSAP (`out/`):** Total `156` berkas (`3,52 MB`), `49` chunk JS (`1,82 MB`). Ketiga chunk GSAP (`c15bf2b0`, `18.13da9d40`, `41.07642c17`) 100% asinkron khusus `anniversary`; **0** impor statis `gsap` di kode sumber dan **0** referensi GSAP di HTML maupun skrip statis non-webpack pada `/`, `/404.html`, `/syarat`, `/privasi`, `/demo/{birthday-story,greeting-lite}`, dan `/pesan/{birthday-story,greeting-lite}`. `0` Google Fonts CDN, `0` `dangerouslySetInnerHTML`, `0` rahasia di `out/`, `0` skrip statis `challenges.cloudflare.com` saat `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong.
- **Verifikasi Sanitasi Penuh (`docs/ANTIGRAVITY_PROMPTS.md` §D):** Telusur seluruh file terlacak (`app/`, `components/`, `lib/`, `templates/`, `public/`, `docs/`, `apps-script/`) dan seluruh riwayat git (`81` commit sebelum commit docs akhir): **0** nama/panggilan orang nyata (hanya tokoh demo fiktif Sari/Bimo, Rani/Dito, Nadia/Fajar), **0** foto/lagu pribadi nyata (seluruh 9 SVG demo, 2 MP3 CC0, dan 1 PNG OG tercatat di `docs/ASSETS.md`), **0** aset karakter pihak lain, **0** URL repo lama (hanya penyebutan nama historis pada `docs/PRD.md`/`docs/TEMPLATES.md`), dan **0** rahasia atau file `.env`/`.clasprc.json` tercommit.
- **UI Audit/Harden/Polish (`impeccable`) & Whole-Branch Code Review:** Audit Chromium headless `360×800` & `1280×800` mencatat `0` horizontal overflow, `0` console/page error, target sentuh `>= 44×44px` (`48px` CTA), kontras `midnight-gold` `>= 7,95:1` / `8,61:1`, dan `scroll-mt-20` pada anchor landing. Whole-branch code review (`cacbe8d..9488c4a`) berstatus **Approved / Ready to merge: Yes** (0 Critical, 0 Important), diikuti satu putaran perbaikan minor defensif (`da90570`) yang seluruhnya terverifikasi **ADDRESSED** pada scoped re-review.
- **Tinjauan Arsitektur Akhir (`improve-codebase-architecture`):** Laporan visual tersimpan di `/data/user/0/com.agy/files/usr/tmp/architecture-review-fase5.html`. **0 blocker pra-rilis**; 4 kandidat pendalaman dicatat untuk pasca-rilis tanpa refactor berisiko sebelum peluncuran: (1) *Frontend Order Session, Credentials & Editor Seam* (`Strong`), (2) *Apps Script Transactional Persistence Seam* (`Strong`), (3) *Apps Script Request Guard, Auth & Action Dispatch* (`Worth exploring`), dan (4) *Template Envelope & Cross-Tier Pure Domain Rules* (`Speculative`).
- **Preview Cloudflare Pages & Uji Manual Mobile (6 Desember 2026):**
  - Build ulang `out/` pada cabang `fase-5` dengan `NEXT_PUBLIC_API_URL` menuju Web App `@11`, `NEXT_PUBLIC_SITE_URL=https://fase-5.temu-waktu-gift-spike.pages.dev`, dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong (`next build --webpack` 18/18 rute statis keluar 0).
  - Deploy pratinjau Cloudflare Pages `--branch=fase-5` live di `https://fase-5.temu-waktu-gift-spike.pages.dev` (`https://1976fb3f.temu-waktu-gift-spike.pages.dev`).
  - Verifikasi HTTP status & header live pada 9 rute: `/` (`200`, `meta robots index, follow`, `og:image`, `x-frame-options: DENY`, CSP; catatan: header `x-robots-tag: noindex` bawaan subdomain pratinjau `*.pages.dev` berasal dari kebijakan Cloudflare Pages preview, bukan `_headers`), `/syarat` (`200`, `meta robots index, follow`), `/privasi` (`200`, `meta robots index, follow`), `/robots.txt` (`200`, `text/plain; charset=utf-8`, 265 B), `/sitemap.xml` (`200`, `application/xml`, 1217 B), `/og/og-default.png` (`200`, `image/png`, 50891 B), `/404-tidak-ada` (`404`, `cache-control: no-store`, `meta robots noindex, nofollow`), `/pesan/birthday-story` (`200`, `x-robots-tag: noindex, nofollow`), dan `/g/demo-sari-bimo` (`200`, `x-robots-tag: noindex, nofollow`, `x-frame-options: DENY`).
  - Pemilik proyek mengonfirmasi uji manual pratinjau Fase 5 di perangkat seluler (HP) lulus; cabang `fase-5` dilanjutkan ke penggabungan lokal ke `master` (tanpa `git push`).
- **Uji E2E Playwright MCP Live (`@11`) & Pembersihan Console Pasca-Rilis (12 Desember 2026):**
  - Siklus E2E browser penuh (`Bagian A–C`) dijalankan lewat Playwright MCP terhadap `https://fase-5.temu-waktu-gift-spike.pages.dev` (`@11`) mencakup rute publik (`360×800` & `1280×800`), ketiga demo, `[MED-2]` (`0` `createOrder` sebelum klik), order uji `TW-3XZU7SM4` (`/pesan/anniversary` -> unggah foto & bukti bayar Drive -> `/preview` -> `/lacak` -> persetujuan admin -> `/kelola` terkunci -> `/g/uji-e2e-pw` pra-unlock `0` bocor -> unlock sandi -> foto Drive `naturalWidth > 0`, GSAP & tombol menghindar -> `Laporkan` `rpt_cur9hnbtqftu`).
  - Dua temuan console minor dari uji Playwright ditutup langsung: (1) menambahkan `app/icon.svg` untuk menghilangkan `404` `/favicon.ico`, dan (2) mengekstrak helper `lib/confetti.ts` (`confetti.create(undefined, { useWorker: false, resize: true })`) bagi `FinaleScene`, `ClosingSection`, `InteractiveSection`, dan `ClosingScene` agar `canvas-confetti` tidak membuat `blob:` Web Worker yang ditolak `Content-Security-Policy` ketat di `public/_headers`.
  - Verifikasi akhir pasca-patch: `npm run lint` (`0` error), `npx tsc --noEmit` (`0` error), Vitest frontend (`17` file / `156` tes lulus termasuk `tests/confetti.test.ts`), `npx next build --webpack` (`19/19` rute statis termasuk `/icon.svg`), serta verifikasi ulang Playwright pada server statis lokal ber-CSP ketat (`127.0.0.1:3411`) pada `/` dan `/demo/anniversary` menghasilkan `0` console error dan `0` warning.


---

## Fase 6 — Redesign 3 Template (Arah A: Tactile & Nuansa Berbeda) (16 Desember 2026)

### Keputusan Teknis Baru (Fase 6)

1. **Zero Breaking Change pada Skema `gift.json` & Backend Apps Script (`@11`):**
   - Seluruh rombakan visual, atmosfer, dan interaksi dibangun murni di lapisan UI (`components/gift/`, `templates/*/scenes/`, `app/layout.tsx`, `app/globals.css`) tanpa menyentuh `apps-script/`, `templates/*/schema.ts`, `lib/order-schema.ts`, maupun `DynamicForm.tsx`, serta tanpa menambah paket npm baru.
2. **Font `Fredoka` Self-Hosted (`next/font/google`):**
   - Menambahkan `Fredoka` (`weight: ["500", "600", "700"]`, variabel `--font-playful`) di `app/layout.tsx` dan `app/globals.css` khusus karakter *playful* `birthday-story` (`IntroScene`, `QuizScene`, `FinaleScene`, `KeepsakeCard` varian `ticket`). Seluruh `.woff2` terbundel lokal di `out/_next/static/media/` dengan `0` permintaan CDN Google Fonts.
3. **Engine Micro-SFX Web Audio Fail-Safe & Kontrol Mute Non-Tabrakan (`lib/sfx.ts` + `SoundTogglePill`):**
   - Sintesis nada singkat (`tap`, `stamp`, `error`, `envelopeOpen`, `celebrate`) melalui `AudioContext` + `OscillatorNode` + `GainNode` dan getaran opsional `navigator.vibrate`, seluruhnya *fail-safe* di SSR maupun browser yang membatasi `localStorage` (`temu_gift_sfx_v1`) atau audio.
   - `SoundTogglePill` memakai `useSyncExternalStore` agar bebas *hydration mismatch* dan ditempatkan `inline` di header `SceneRunner` (`steps`) serta `floating` di pojok kanan atas `anniversary` (`x: 300, y: 12, 44×44px` pada `360×800`) sehingga tidak bertabrakan dengan `MusicPlayer` (kanan bawah) maupun `"Atur Demo"` / `"Laporkan"` (kiri bawah).
4. **Canvas `willReadFrequently`, Live-Region Reveal, & Aksesibilitas `WaxSealEnvelope`:**
   - Pada `ScratchPolaroid.tsx`: menambahkan `{ willReadFrequently: true }` pada `canvas.getContext("2d")` untuk menghilangkan peringatan readback `getImageData` di Chromium, mengganti `setRevealed` updater bersampingan menjadi guard `revealedRef` yang bersih, mempertahankan elemen `role="status" aria-live="polite"` setelah foto terungkap (`FinaleScene` memakai `scratchable` + `initiallyRevealed={hasUnlockedPolaroid}`), menyediakan tombol `"Buka foto langsung"` (`min-h-[44px]`), dan membuka foto otomatis saat `prefers-reduced-motion: reduce`.
   - Pada `WaxSealEnvelope.tsx`: memindahkan `aria-hidden="true"` hanya ke elemen dekoratif lipatan amplop (bukan pembungkus tombol segel utama) dan memastikan fokus berpindah mulus ke konten yang terbuka di `IntroScene` & `LetterSection`.
5. **Jaminan Kontras Fase Malam `anniversary` & Lightbox Focus Retention:**
   - Pada `anniversary`, saat `LetterSection`–`ClosingSection` memasuki viewport (`IntersectionObserver` `rootMargin: "-25% 0px -25% 0px"`), `NightAtmosphereLayer` menyala dengan langit gelap hangat (`#101122 -> #241C34`) berbintang/kunang-kunang/lentera deterministik. Seluruh kontrol di atas langit malam (`WaxSealEnvelope`, `KeepsakeCard` `boarding-pass`, `SoundTogglePill`, dan footer `ClosingSection`) memakai permukaan/teks/focus-outline berkontras tinggi (`>= 4.5:1` teks & `>= 3:1` outline di ke-5 preset tema termasuk `rose`, `sage`, `ocean`).
   - Lightbox `GallerySection.tsx` melacak transisi buka/tutup lewat `wasOpenRef` agar navigasi `"Sebelumnya"`/`"Berikutnya"` tidak menarik fokus kembali ke tombol tutup `X`.

### Hasil Verifikasi Fase 6 (`d0ee5f8`)

- **Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):** `git diff master -- apps-script/` kosong; `npm run test` **19 file / 347 tes LULUS**.
- **Frontend (`$HOME/.cache/temu_gift-exec`):**
  - `npm run lint`: **0 error, 0 warning**.
  - `npx tsc --noEmit`: **0 error**.
  - `npm run test`: **19 file / 166 tes LULUS** (termasuk `tests/sfx.test.ts` 7 tes & `tests/tactile-helpers.test.ts` 3 tes).
  - `NEXT_TEST_WASM_DIR=... npx next build --webpack`: **19/19 rute statis LULUS** (`Fredoka` `.woff2` terbundel lokal).
- **Isolasi GSAP & Sanitasi `out/`:** `0` impor statis `gsap` di kode sumber; ke-4 chunk GSAP (`18.13da9d40760a09c0.js`, `744.4ab31f274ebb736e.js`, `911.3f3c12bdca9e18cf.js`, `c15bf2b0.2b185887a6abf7ca.js`) terisolasi khusus `anniversary` (`0` referensi pada `index.html`, `demo/{birthday-story,greeting-lite}.html`, `pesan/{birthday-story,greeting-lite}.html`, `syarat.html`, `privasi.html`, `404.html`); `0` CDN Google Fonts; `0` `dangerouslySetInnerHTML`; `0` rahasia.
- **Playwright MCP pada `out/` Lokal Ber-CSP Ketat (`public/_headers` di `127.0.0.1:3411`, `360×800` & `1280×800`):**
  - Rute teruji: `/`, `/demo/birthday-story` (amplop segel keyboard `Enter`, kuis salah+benar+stempel, surat bergaris washi tape, gosok `<canvas>` & `"Buka foto langsung"`, tiket penutup, preset `Midnight Gold` & `Sunset`, `"Uji Layar Kunci"`, dan `prefers-reduced-motion: reduce`), `/demo/greeting-lite` (amplop `stationery`, pesan, polaroid mini, kartu pos `postmark`), `/demo/anniversary` (hook, peta jalur pos + stempel, lightbox focus retention, fase malam `nightOpacity: "1"`, amplop romantis, tombol menghindar + `"Mau banget!"`, `boarding-pass`, cek koordinat anti-overlap di `360×800`), `/g/demo-sari-bimo`, serta `/g/demo-sari-kunci` (pra-unlock `0` kebocoran DOM, sandi salah -> `#unlock-error`, sandi `"bintang25"` -> terbuka).
  - Hasil: **0 console error**, **0 warning**, **0 page error**, dan **0 horizontal overflow** di seluruh rute & viewport.
- **Whole-Branch Code Review (`master..HEAD`):** Menemukan 1 Critical (`aria-hidden` pada pembungkus tombol segel `WaxSealEnvelope`) & 4 Important (focus steal lightbox, focus drop pasca-buka amplop, kontras teks `opacity-50`/`opacity-75`, dan kontras outline fokus malam di `rose`/`sage`/`ocean`) — seluruhnya diperbaiki di `d0ee5f8` dan diverifikasi ulang lewat lint, tsc, Vitest, build, isolasi GSAP, dan Playwright MCP.


### Pembaruan UAT Mobile — Progressive Reveal & Stabilitas Segel (22 Desember 2026)

1. **Progressive Reveal Bertahap `anniversary` (`AnniversaryScrollExperience`, `LetterSection`, `InteractiveSection`, `ClosingSection`):**
   - `InteractiveSection` dan `ClosingSection` (Boarding Pass) kini tidak dirender ke DOM sebelum penerima membuka segel amplop surat dan menekan `"Lanjut ke Pertanyaan"` (atau `"Buka Boarding Pass Kenangan"` bila interaktif nonaktif / setelah klik `"Ya"`). Tersedia pula tautan aksesibel `"Tetap lanjut ke penutup"` setelah 5 percobaan tombol menghindar.
   - `data-anniv-reveal=""` dilepas dari `InteractiveSection` & `ClosingSection` (diganti transisi `motion.div` langsung) agar section yang di-mount dinamis pasca-init GSAP tidak terjebak di `opacity: 0`. Seluruh state tahap di-reset saat `"Putar ulang cerita"`.
2. **Progressive Reveal Tiket `birthday-story` (`FinaleScene`):**
   - Saat ada foto dan `prefers-reduced-motion` nonaktif, `FinaleScene` menampilkan `ScratchPolaroid` sebagai fokus utama lebih dulu; thumbnail foto, `KeepsakeCard` (`KADO ULANG TAHUN`), footer, serta `playSfx("celebrate")` + konfeti baru muncul satu kali (`hasCelebratedRef`) setelah polaroid terbuka lewat gosokan atau tombol `"Buka foto langsung"`.
3. **Stabilitas Hitbox Segel (`app/globals.css`):**
   - `@keyframes gift-seal-pulse` diubah dari `transform: scale(...)` menjadi animasi halo `box-shadow` agar posisi dan ukuran hitbox tombol segel tetap diam saat diketuk.
4. **Verifikasi Ulang & Preview:**
   - Apps Script `npm run test`: **19 file / 347 tes LULUS** (`git diff master -- apps-script/` kosong).
   - Frontend: `npm run lint` (`0` error/warning), `npx tsc --noEmit` (`0` error), `npm run test` (**19 file / 166 tes LULUS**), `npx next build --webpack` (**19/19 rute statis**, `0` leak 4 chunk GSAP, `0` CDN).
   - Playwright MCP (`127.0.0.1:3411` ber-CSP `public/_headers`, `360×800`): membuktikan count `0 -> 1` pada tiap gerbang `anniversary` (termasuk klik langsung tombol segel `.first().click()`, skip setelah 5× dodge, dan reset restart) dan `birthday-story` (sebelum/sesudah `"Buka foto langsung"` dan gosok pointer `<canvas>`), dengan **0 console error**, **0 warning**, **0 page error**, dan **0 horizontal overflow**.

### Konfirmasi Uji Manual HP Final & Penutupan Branch (22 Desember 2026)

- Pemilik proyek mengonfirmasi hasil uji ulang preview Cloudflare Pages (`https://fase-6-template-redesign.temu-waktu-gift-spike.pages.dev`, deployment `ea481716`) di perangkat HP sudah pas dan rapi (progressive reveal `anniversary` & `birthday-story`, stabilitas hitbox tombol segel, serta tampilan lintas tema).
- Branch `fase-6-template-redesign` digabung lokal ke `master` (Opsi 1 `finishing-a-development-branch`, tanpa `git push` ke remote).
