# Rencana Implementasi Fase 2 — Alur Order

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:subagent-driven-development` (disarankan bila subagent tersedia) atau `superpowers:executing-plans` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk seluruh logika murni di `apps-script/src/core/` (hardening, slug, media/magic bytes, validasi order, rate limit, handler) serta utilitas & skema `zod` frontend (`lib/slug.ts`, `lib/order-schema.ts`), WAJIB memakai `superpowers:test-driven-development` (tes merah dulu → implementasi minimal → tes hijau). Untuk UI/visual, gunakan verifikasi manual + `impeccable onboard` & `impeccable audit`. Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Menyelesaikan hardening minor dari handoff Fase 1 dan membangun alur order penuh tanpa akun di Apps Script + Next.js static export: formulir dinamis bertahap berbasis `formSteps` dengan autosave, unggah foto berurutan terkompresi (maks 12 foto + verifikasi magic bytes di server), pemilih 5 tema & musik, password + hint opsional, custom slug + cek ketersediaan, halaman sukses tampil-sekali dengan tombol "Simpan ke WhatsApp saya", halaman `/kelola` (lanjut edit + instruksi bayar QRIS/WA + unggah bukti bayar ke folder Drive non-dibagikan), halaman `/preview` ber-watermark `noindex`, dan halaman `/lacak` status-saja tanpa bocor konten.

**Architecture:** Seluruh 10 action backend Fase 2 (`createOrder`, `getOrder`, `saveOrder`, `submitOrder`, `uploadPhoto`, `deletePhoto`, `uploadPaymentProof`, `track`, `getPreview`, `checkSlugAvailability`) dibangun dari fungsi murni bebas-Node/bebas-GAS di `apps-script/src/core/` dengan dependency injection (`OrderRepository`, `OrderDriveStore`, `TurnstileVerifier`, `CacheStore`) sehingga dapat diuji tuntas lewat Vitest sebelum dibundel `esbuild` ke Google Apps Script. Draf tersimpan di tab `Orders` dan `Gifts` dengan `public_id` kosong sampai disetujui admin (Fase 3), sehingga draf secara struktural tidak pernah dapat dibuka dari `/g/[slug]`. Di frontend Next.js 16 static export (`output: 'export'`, `trailingSlash: false`), `TemplateDefinition.formSteps` menjadi sumber kebenaran tunggal bagi `DynamicForm` (mendukung prop `mode: "buyer" | "admin"` untuk dipakai ulang di Fase 3), sementara rute rewrite `/kelola`, `/preview`, dan `/lacak` membaca kode order + parameter `?t=` dari `window.location` lewat `useSyncExternalStore` agar kompatibel 100% dengan static export dan Cloudflare Pages `_redirects`.

**Tech Stack:** Next.js 16.4.6 (`output: 'export'`, `trailingSlash: false`), React 19, TypeScript 5.9, Tailwind CSS v4, Zod v4, Framer Motion 14, `lucide-react`, `browser-image-compression`, Vitest (backend & frontend), Google Apps Script V8 (`clasp` 3.4.1 + `esbuild` + Drive Advanced Service v2).

**Spec:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-1.md`, `docs/PRD.md` (Modul B, Modul C, Lampiran A), `docs/ARCHITECTURE.md` (§4–§7, §9–§10), `docs/TEMPLATES.md` (§1, §4), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 2), `docs/SKILLS_WORKFLOW.md` (§3).

---

## Global Constraints

- **Lingkup ketat Fase 2 SAJA:** JANGAN membuat menu admin di Google Sheet (`onOpen`, `admin.ts`), tanda tangan admin (`?a=`), cron harian (`cron.ts`), tombol Laporkan / action `report`, halaman landing lengkap, halaman penuh `/syarat` & `/privasi` (cukup modal/ringkasan rapi dari PRD Lampiran A untuk kotak centang), template `anniversary`, atau template `greeting-lite`.
- **Static export Next.js 16:** `output: 'export'`, `trailingSlash: false`, `images: { unoptimized: true }`. Tidak ada Route Handler, Server Action, middleware, `next/image` optimizer, atau OG dinamis. Baca `window.location.pathname` & `window.location.search` via `useSyncExternalStore` pada rute rewrite (`/kelola`, `/preview`, `/lacak`) untuk menghindari masalah prerender `useSearchParams` sesuai dokumentasi lokal `node_modules/next/dist/docs/`.
- **Kompatibilitas rute `/pesan/sukses` vs `/pesan/[templateId]` (`docs/DECISIONS.md` #3):** Wajib diverifikasi saat `npm run build` bahwa `out/pesan/sukses.html` dan `out/pesan/birthday-story.html` keduanya terbangun bersih tanpa konflik, dan `templateId` menolak nilai selain template terdaftar.
- **Bahasa & istilah domain:** Semua teks UI dalam Bahasa Indonesia santai namun sopan, mengikuti kamus `CONTEXT.md` (**Pembeli**, **Penerima**, **Admin**, **Gift**, **Template**, **Scene**, **Tema**, **Paket**, **Order**, **Kode Order**, **Tautan Kelola**, **Preview**, **Unlock Token**, **Masa Aktif**, **Masa Tenggang**).
- **Keamanan endpoint publik Apps Script:**
  - Validasi semua input, token, MIME, magic bytes, kuota, dan status di server. Jangan menaruh rahasia di frontend.
  - `manageToken` = 32 byte acak base64url, ditampilkan sekali di respons `createOrder`, disimpan sebagai `HMAC-SHA256(HMAC_SECRET, token)`, diverifikasi waktu-konstan (`timingSafeEqual`).
  - Semua transisi status (`draft -> awaiting_payment`, `rejected -> awaiting_payment`, `awaiting_payment -> in_review`) WAJIB melalui `canTransition(from, to)`.
  - Folder `orders/<order_code>/` untuk foto gift dibagikan `ANYONE_WITH_LINK` (`VIEW`), sedangkan folder `payment-proofs/` dan file bukti bayar di dalamnya WAJIB `PRIVATE` / `Permission.NONE` (**TIDAK dibagikan**).
  - `/lacak` (`track`) HANYA mengembalikan status & cap waktu order — **TANPA** konten, foto, nama penerima/pengirim, nomor WA, slug, `publicId`, maupun catatan personal.
  - Kode order demo `TW-DEMO0001` & `TW-DEMO0002` di Sheet uji tidak memiliki `manage_token_hash` dan mengandung karakter `0`/`1` di luar `ORDER_CODE_ALPHABET`, sehingga tidak pernah dapat diakses/dimodifikasi lewat endpoint Fase 2 maupun mengganggu `/lacak`.
  - Semua penulisan ke Google Sheets dibungkus `LockService.getScriptLock()` (`tryLock`) dan dilakukan dalam batch (`getValues`/`setValues`).
  - Di `apps-script/src/core/`, JANGAN menggunakan `node:crypto`, `Buffer`, `atob`/`btoa`, `crypto.getRandomValues`, atau `new URL()`.
- **Kualitas UI, Aksesibilitas & Aset:**
  - Tidak ada `dangerouslySetInnerHTML`, tidak ada script/CSS/font dari CDN (termasuk tidak memuat script CDN Turnstile secara paksa; field `turnstileToken` didukung opsional sesuai kebijakan CSP ketat `script-src 'self'`).
  - Palet merujuk 5 preset resmi `DESIGN.md` / `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`); kontras teks WCAG AA `>= 4,5:1`, batas input `>= 3,0:1`, target sentuh `>= 44×44px`, font input HP `>= 16px`, huruf script (`Caveat`) hanya untuk tanda tangan/caption polaroid `>= 20px`.
  - Hormati `prefers-reduced-motion`; audio pratinjau hanya berbunyi setelah interaksi ketukan pengguna.
  - Seluruh rute pembeli (`/pesan`, `/pesan/*`, `/kelola`, `/kelola/*`, `/preview`, `/preview/*`, `/lacak`, `/lacak/*`) berstatus `noindex, nofollow`.
- **Catatan lingkungan Android lokal (FUSE `noexec`):** Jalankan perintah `npm run test`, `npm run lint`, `npx tsc --noEmit`, dan `npm run build` (`--webpack`) melalui cache f2fs `$HOME/.cache/temu_gift-exec` seperti terdokumentasi di `docs/DECISIONS.md`.
- **Pemetaan skill:** Tidak memakai paket `antislop` dan tidak memakai `tdd` mattpocock.

---

## Peta Struktur File Fase 2

| File | Aksi | Tanggung Jawab |
|---|---|---|
| `apps-script/src/Code.ts` | Modify | Hardening catch block (`Logger.log`, pesan `INTERNAL` generik, hapus cabang `RATE_LIMITED:` tak terpakai) + routing 10 action Fase 2 + `phase: 2` |
| `apps-script/src/core/handlers.ts` | Modify | Hardening `inspectPasswordProtection` (`hasHash !== hasSalt` fail-closed `INTERNAL`) + perluas `OrderRecord` (18 kolom) |
| `apps-script/src/core/status.ts` | Modify | Hardening `evaluateGiftAccess` (`NaN` pada `expiresAt` fail-closed `EXPIRED`) + helper `isEditableOrderStatus` & `isDraftExpired` |
| `apps-script/src/core/tokens.ts` | Modify | Hardening `assertValidHmacSecret` (`secret.trim().length < 16`) |
| `apps-script/src/core/slug.ts` | Create | Normalisasi, validasi pola `8–40` char, daftar kata terlarang, & pembangkit akhiran acak 4 karakter |
| `apps-script/src/core/media.ts` | Create | Dekoder base64 murni bebas-Buffer, batas ukuran, whitelist MIME (`image/jpeg\|png\|webp`), deteksi **magic bytes**, sanitasi nama file, batas foto per template |
| `apps-script/src/core/order-validation.ts` | Create | Validasi kontak pembeli (`buyerName`, normalisasi WA), password & hint, validasi draf parsial untuk `saveOrder`, dan aturan template yang dapat dipesan |
| `apps-script/src/core/ratelimit.ts` | Modify | Tambah konstanta batas laju Fase 2 (`createOrder` 20/jam, `uploadPhoto` 40/jam/order, `uploadPaymentProof` 10/jam/order, `track` 10/10m/kode + 60/10m global, `checkSlug` 60/10m global) |
| `apps-script/src/core/order-handlers.ts` | Create | 10 handler murni Fase 2 (`handleCreateOrder`, `handleGetOrder`, `handleSaveOrder`, `handleSubmitOrder`, `handleUploadPhoto`, `handleDeletePhoto`, `handleUploadPaymentProof`, `handleTrack`, `handleGetPreview`, `handleCheckSlugAvailability`) berbasis DI |
| `apps-script/src/turnstile.ts` | Create | Verifikasi Cloudflare Turnstile opsional via `UrlFetchApp` bila Script Property `TURNSTILE_SECRET` terpasang |
| `apps-script/src/drive.ts` | Modify | Manajemen folder `orders/<order_code>/` (`ANYONE_WITH_LINK` `VIEW`), folder `payment-proofs/` (`PRIVATE` / `NONE`), unggah blob signed-byte, dan `removeFilePermanently` via `Drive.Files.remove` |
| `apps-script/src/sheets.ts` | Modify | Perluas `createSheetsRepository()` untuk baca/tulis batch `Orders`, `Gifts`, `Assets` dengan `LockService` (`createOrderWithGift`, `updateOrderAndGift`, `findGiftByOrderCode`, `findGiftByCustomSlug`, `addAssetRecord`, `findAssetById`, `deleteAssetRecord`, `recordPaymentProofAndSubmitReview`, `setOrderDriveFolderId`) |
| `apps-script/tests/*.test.ts` | Create/Modify | Tes TDD Vitest untuk hardening (`status`, `tokens`, `handlers`), `slug`, `media`, `order-validation`, `ratelimit`, `order-handlers`, dan integrasi `services` |
| `lib/api/types.ts` & `lib/api/gas.ts` | Modify | Kontrak tipe dan implementasi `GiftApi` untuk 10 action Fase 2 |
| `lib/slug.ts` | Create | Validasi, normalisasi, dan generator akhiran acak slug kustom sisi klien (identik aturan server) |
| `lib/image.ts` | Create | Kompresi gambar klien via `browser-image-compression` (`useWebWorker: false`), validasi awal MIME, dan konversi ke base64 |
| `lib/order-schema.ts` | Create | Skema Zod v4 untuk kontak pembeli, password + hint, custom slug, tema, submit order, serta helper tautan `wa.me` ("Simpan ke WhatsApp saya" & konfirmasi WA admin) |
| `templates/types.ts` & `templates/birthday-story/index.ts` | Modify | Tambah tipe `FormStepDefinition`/`FormFieldDefinition`, `formSteps` (6 langkah), `createEmptyContent()`, dan `maxPhotos: 12` pada `TemplateDefinition` & `birthdayStoryTemplate` |
| `components/gift/Watermark.tsx` | Create | Overlay watermark diagonal berulang + banner atas "Preview, belum aktif" (aksesibel di preset terang & gelap, tanpa tombol bagikan) |
| `components/order/ThemePicker.tsx` | Create | Pemilih 5 preset tema resmi (`lib/themes.ts`) & 3 gaya gerak (`calm`, `playful`, `cinematic`) |
| `components/order/MusicPicker.tsx` | Create | Pemilih musik (`none`, `library` dengan pratinjau audio interaksi & empty state ramah, `embed` Spotify/YouTube tervalidasi) |
| `components/order/CustomSlugField.tsx` | Create | Input custom slug, normalisasi, tombol akhiran acak 4 karakter, & cek ketersediaan via `giftApi.checkSlugAvailability` |
| `components/order/TermsSummaryModal.tsx` | Create | Modal aksesibel ringkasan draf Syarat Layanan & Kebijakan Privasi (merujuk PRD Lampiran A + catatan foto Drive) |
| `components/order/PhotoUploader.tsx` | Create | Unggah foto maks 12 berurutan (kompresi → upload satu per satu → progres & tombol retry), caption, hapus foto, pilih polaroid utama |
| `components/order/DynamicForm.tsx` | Create | Wizard form bertahap dari `template.formSteps` (mendukung `mode?: "buyer" \| "admin"`), validasi per langkah, autosave draf ter-debounce + cadangan `localStorage`, indikator simpan |
| `app/pesan/layout.tsx` | Create | Metadata `noindex, nofollow` untuk seluruh rute `/pesan/*` |
| `app/pesan/[templateId]/page.tsx` & `OrderWizardClient.tsx` | Create | Halaman statis `generateStaticParams` (`birthday-story`), pemulihan draf aktif, `DynamicForm`, alih sekali-pakai ke `/pesan/sukses` via `sessionStorage` |
| `app/pesan/sukses/page.tsx` | Create | Tampilkan Kode Order + Tautan Kelola SEKALI, tombol salin, tombol "Simpan ke WhatsApp saya" (`wa.me`), tautan ke `/kelola` & `/preview`, serta empty state saat dibuka langsung |
| `app/kelola/layout.tsx` & `app/kelola/page.tsx` | Create/Modify | Halaman klien `/kelola/[kode]?t=`, `noindex`, tab Ringkasan & Pembayaran (nominal, QRIS, instruksi, WA admin, unggah bukti bayar → `in_review`) + tab Edit Isi Gift (`DynamicForm`) |
| `app/preview/layout.tsx` & `app/preview/page.tsx` | Create/Modify | Halaman klien `/preview/[kode]?t=`, `noindex`, `Watermark` + `SceneRunner` + `MusicPlayer`, tanpa tombol bagikan, tidak memanggil `view` |
| `app/lacak/layout.tsx` & `app/lacak/page.tsx` | Create/Modify | Halaman klien `/lacak` & `/lacak/[kode]`, `noindex`, form cari Kode Order + linimasa status saja (0 konten) |
| `public/_headers` & `app/page.tsx` | Modify | Tambah header `X-Robots-Tag: noindex, nofollow` untuk `/pesan` & `/pesan/*`; tambah tautan cepat `/pesan/birthday-story` & `/lacak` di placeholder beranda |
| `tests/*.test.ts` | Create/Modify | Tes Vitest frontend untuk `lib/slug.ts`, `lib/order-schema.ts`, dan `formSteps` di `template-registry.test.ts` |
| `docs/DECISIONS.md` & `docs/handoff/fase-2.md` | Modify/Create | Catatan keputusan Fase 2 (termasuk penutupan DECISIONS #3 & catatan Turnstile CSP) dan handoff Fase 2 |

---

## Rincian Tugas (Task-by-Task)

### Task 0: Hardening Minor dari Handoff Fase 1 (TDD)

**Files:**
- Modify: `apps-script/src/core/status.ts:88-102`
- Modify: `apps-script/src/core/tokens.ts:29-39`
- Modify: `apps-script/src/core/handlers.ts:297-313`
- Modify: `apps-script/src/Code.ts:147-161`
- Test: `apps-script/tests/status.test.ts`, `apps-script/tests/tokens.test.ts`, `apps-script/tests/handlers.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Consumes: fungsi eksisting `evaluateGiftAccess`, `assertValidHmacSecret`, `handleGetGift`, `handleUnlock`, `doPost`.
- Produces: perilaku fail-closed pada `expiresAt` tidak dapat di-parse (`EXPIRED`), `hasHash !== hasSalt` (`INTERNAL`), `secret.trim().length < 16` (throw), serta error catch generik di `Code.ts` dengan pencatatan `Logger.log(rawMsg)`.

- [ ] **Step 1: Tulis tes gagal (RED) untuk 4 celah hardening**
  - `status.test.ts`: `evaluateGiftAccess` dengan `expiresAt: "bukan-tanggal"` mengembalikan `{ allowed: false, code: "EXPIRED" }`.
  - `tokens.test.ts`: `assertValidHmacSecret("   pendek          ")` (panjang total >= 16, panjang setelah `trim()` < 16) wajib melempar error.
  - `handlers.test.ts`: `handleGetGift` dan `handleUnlock` pada gift dengan `passwordHash: ""` dan `passwordSalt: "salt-yatim"` mengembalikan `error.code === "INTERNAL"`.
  - `services.test.ts`: `doPost` yang memicu exception internal tidak mengembalikan `rawMsg` ke klien (mengembalikan pesan generik `"Terjadi kesalahan internal pada server."`) dan memanggil `Logger.log`.
- [ ] **Step 2: Jalankan Vitest Apps Script dan pastikan tes baru gagal (RED)**
  - Run: `npm run test` di `apps-script/`
  - Expected: 4 kasus uji baru FAIL.
- [ ] **Step 3: Terapkan perbaikan minimal di `status.ts`, `tokens.ts`, `handlers.ts`, dan `Code.ts`**
  - `status.ts`: `if (Number.isNaN(expiresMs) || expiresMs <= nowMs) return { allowed: false, code: "EXPIRED", ... };`
  - `tokens.ts`: `if (typeof secret !== "string" || secret.trim().length < MIN_HMAC_SECRET_LENGTH) throw ...`
  - `handlers.ts`: `if (hasHash !== hasSalt) return { kind: "corrupt", response: errorResponse("INTERNAL", "Konfigurasi kata sandi gift tidak valid.") };`
  - `Code.ts`: hapus cabang `if (rawMsg.startsWith("RATE_LIMITED:"))`; panggil `Logger.log(rawMsg);` lalu kembalikan `errorResponse("INTERNAL", "Terjadi kesalahan internal pada server.")`.
- [ ] **Step 4: Jalankan Vitest Apps Script dan pastikan seluruh tes lulus (GREEN)**
  - Run: `npm run test && npm run typecheck` di `apps-script/`
  - Expected: seluruh tes PASS (122 lama + 4+ baru).
- [ ] **Step 5: Commit**
  - `git commit -m "fix(apps-script): apply phase 1 security hardening items"`

---

### Task 1: Validator & Generator Custom Slug di `apps-script/src/core/slug.ts` (TDD)

**Files:**
- Create: `apps-script/src/core/slug.ts`
- Create: `apps-script/tests/slug.test.ts`

**Interfaces:**
- Consumes: `PUBLIC_ID_ALPHABET`, `type RandomBytesFn` dari `apps-script/src/core/codes.ts`.
- Produces:
  - `MIN_CUSTOM_SLUG_LENGTH = 8`, `MAX_CUSTOM_SLUG_LENGTH = 40`
  - `RESERVED_SLUGS: ReadonlySet<string>`
  - `normalizeSlugInput(raw: string): string`
  - `validateCustomSlug(raw: unknown): { ok: true; slug: string } | { ok: false; error: string }`
  - `appendRandomSlugSuffix(base: string, randomBytes: RandomBytesFn): string`

- [ ] **Step 1: Tulis tes gagal (RED) di `apps-script/tests/slug.test.ts`**
  - Uji normalisasi (`"  Dina Ultah! 25  "` -> `"dina-ultah-25"`, underscore/spasi/tanda hubung ganda dikompres).
  - Uji batas panjang: 7 char ditolak, 8 char diterima, 40 char diterima, 41 char ditolak.
  - Uji pola: awalan `-`, akhiran `-`, `--`, karakter non-ASCII/spasi/titik/slash ditolak.
  - Uji kata terlarang (`admin`, `kelola`, `preview`, `lacak`, `pesan`, `sukses`, `temu-waktu`, segmen kata terlarang seperti `admin-sari-1234`, serta kata kasar/terlarang dasar) ditolak.
  - Uji `appendRandomSlugSuffix`: menghasilkan akhiran 4 karakter dari `PUBLIC_ID_ALPHABET`, panjang akhir selalu dalam `8..40`, memangkas base panjang secara aman tanpa menyisakan `-` di ujung.
- [ ] **Step 2: Jalankan Vitest dan pastikan gagal (RED)**
  - Run: `npx vitest run tests/slug.test.ts` di `apps-script/`
- [ ] **Step 3: Implementasikan `apps-script/src/core/slug.ts`**
  - Implementasi murni tanpa dependensi Node/GAS.
- [ ] **Step 4: Jalankan Vitest dan pastikan lulus (GREEN)**
  - Run: `npx vitest run tests/slug.test.ts` di `apps-script/`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(apps-script): add custom slug validator and suffix generator"`

---

### Task 2: Validasi Upload Gambar & Pemeriksaan Magic Bytes di `apps-script/src/core/media.ts` (TDD)

**Files:**
- Create: `apps-script/src/core/media.ts`
- Create: `apps-script/tests/media.test.ts`

**Interfaces:**
- Consumes: tidak ada dependensi eksternal (murni ES2020).
- Produces:
  - `ALLOWED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp"] as const`
  - `AllowedImageMime`
  - `MAX_PHOTO_BYTES = 1_048_576` (1 MB)
  - `MAX_PAYMENT_PROOF_BYTES = 2_097_152` (2 MB)
  - `decodeStandardBase64(raw: string, maxBytes: number): { ok: true; bytes: Uint8Array } | { ok: false; error: string }`
  - `detectImageMimeFromBytes(bytes: Uint8Array): AllowedImageMime | null`
  - `getMaxPhotosForTemplate(templateId: string): number`
  - `validateUploadedImage(input: { filename?: unknown; mime?: unknown; dataBase64?: unknown; maxBytes: number; fallbackPrefix: "photo" | "bukti-bayar" }): { ok: true; bytes: Uint8Array; mime: AllowedImageMime; sizeBytes: number; safeFilename: string } | { ok: false; error: string }`

- [ ] **Step 1: Tulis tes gagal (RED) di `apps-script/tests/media.test.ts`**
  - Uji `detectImageMimeFromBytes`: header valid JPEG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF....WEBP`) mengembalikan MIME yang benar.
  - Uji penolakan magic bytes palsu: SVG (`<svg...`), HTML (`<html>`), GIF (`GIF89a`), PDF (`%PDF`), buffer kosong, buffer terpotong (`< 3` byte) mengembalikan `null`.
  - Uji `validateUploadedImage`:
    - Menerima JPEG/PNG/WebP valid (baik base64 polos maupun dengan prefix `data:image/...;base64,`).
    - Menolak MIME mismatch (klaim `image/jpeg` tetapi magic bytes PNG atau SVG/HTML).
    - Menolak MIME di luar whitelist (`image/svg+xml`, `image/gif`, `application/pdf`).
    - Menolak payload melebihi `maxBytes` (sebelum dan sesudah decode) dan base64 tidak valid.
    - Menyanitasi `filename` dari path traversal (`../../evil.jpg` -> aman) dan memberi ekstensi sesuai `detectedMime`.
  - Uji `getMaxPhotosForTemplate`: `birthday-story` -> 12, `anniversary` -> 12, `greeting-lite` -> 4.
- [ ] **Step 2: Jalankan Vitest dan pastikan gagal (RED)**
  - Run: `npx vitest run tests/media.test.ts` di `apps-script/`
- [ ] **Step 3: Implementasikan `apps-script/src/core/media.ts`**
  - Dekoder base64 standar murni (tanpa `Buffer`/`atob`), cek batas panjang string base64 sebelum alokasi `Uint8Array`, cek magic bytes ketat, dan sanitasi nama file.
- [ ] **Step 4: Jalankan Vitest dan pastikan lulus (GREEN)**
  - Run: `npx vitest run tests/media.test.ts` di `apps-script/`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(apps-script): add pure base64 image and magic-bytes validator"`

---

### Task 3: Validasi Order, Draf Parsial, Status Editable, & Konstanta Rate Limit Fase 2 (TDD)

**Files:**
- Create: `apps-script/src/core/order-validation.ts`
- Modify: `apps-script/src/core/status.ts`
- Modify: `apps-script/src/core/ratelimit.ts`
- Create: `apps-script/tests/order-validation.test.ts`
- Modify: `apps-script/tests/status.test.ts`, `apps-script/tests/ratelimit.test.ts`

**Interfaces:**
- Consumes: `validateThemeConfig`, `MAX_CONTENT_JSON_CHARS` (`gift-validation.ts`), `validateAndNormalizeEmbedUrl` (`embed.ts`), `OrderStatus` (`status.ts`).
- Produces:
  - Di `status.ts`: `isEditableOrderStatus(status: string): boolean` (`draft | awaiting_payment | rejected`), `isDraftExpired(status: string, draftExpiresAt: string, nowMs?: number): boolean` (fail-closed bila non-kosong dan `NaN` atau `<= nowMs` pada `draft | awaiting_payment`).
  - Di `ratelimit.ts`: `CREATE_ORDER_RATE_LIMIT`, `UPLOAD_PHOTO_RATE_LIMIT`, `UPLOAD_PAYMENT_PROOF_RATE_LIMIT`, `TRACK_PER_CODE_RATE_LIMIT`, `TRACK_GLOBAL_RATE_LIMIT`, `CHECK_SLUG_RATE_LIMIT`.
  - Di `order-validation.ts`:
    - `ORDERABLE_TEMPLATE_IDS = ["birthday-story"] as const`
    - `isOrderableTemplateId(id: unknown): id is "birthday-story"`
    - `normalizeWhatsappNumber(raw: string): string`
    - `validateBuyerName(raw: unknown, required: boolean)`
    - `validateBuyerWhatsapp(raw: unknown, required: boolean)`
    - `validateOrderPasswordInput(rawPassword: unknown, rawHint: unknown)`
    - `validateBirthdayStoryDraftContent(raw: unknown, opts?: { allowedAssetIds?: ReadonlySet<string> })` (memvalidasi struktur, ukuran `<= 50.000`, batas panjang maksimum, `photos[].assetId` milik order ini, dan `embedUrl` bila diisi, sambil mengizinkan field teks yang masih kosong pada tahap draf)
    - `createDefaultBirthdayStoryDraftContent(): Record<string, unknown>`

- [ ] **Step 1: Tulis tes gagal (RED)**
  - `status.test.ts`: uji `isEditableOrderStatus` (`draft`/`awaiting_payment`/`rejected` true; `in_review`/`active`/`expired`/`deleted` false) dan `isDraftExpired` (termasuk `NaN` fail-closed pada `draft`/`awaiting_payment`, tetapi tidak menandai `in_review`/`active` sebagai draft expired).
  - `ratelimit.test.ts`: uji konstanta batas Fase 2 sesuai `ARCHITECTURE.md` §6 (`20/3600`, `40/3600`, `10/600`, `60/600`).
  - `order-validation.test.ts`: uji normalisasi nomor WA (`0812-3456-7890` -> `6281234567890`, `+62 812...` -> `62812...`, tolak terlalu pendek/panjang/huruf), validasi password (`4..60` char), `isOrderableTemplateId` (menolak `sukses`, `anniversary`, `greeting-lite` di Fase 2), serta `validateBirthdayStoryDraftContent` (mengizinkan draf setengah isi, menolak string > batas max, menolak JSON > 50.000 char, menolak `assetId` asing, menolak `embedUrl` host tak diizinkan).
- [ ] **Step 2: Jalankan Vitest dan pastikan gagal (RED)**
  - Run: `npx vitest run tests/status.test.ts tests/ratelimit.test.ts tests/order-validation.test.ts` di `apps-script/`
- [ ] **Step 3: Implementasikan perubahan pada `status.ts`, `ratelimit.ts`, dan `order-validation.ts`**
- [ ] **Step 4: Jalankan Vitest dan pastikan lulus (GREEN)**
  - Run: `npx vitest run tests/status.test.ts tests/ratelimit.test.ts tests/order-validation.test.ts` di `apps-script/`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(apps-script): add order draft validation, editable status helpers, and phase 2 rate limits"`

---

### Task 4: 10 Handler Action Murni Fase 2 di `apps-script/src/core/order-handlers.ts` (TDD)

**Files:**
- Modify: `apps-script/src/core/handlers.ts` (perluas `OrderRecord` dengan 18 field penuh & ekspor tipe bersama)
- Create: `apps-script/src/core/order-handlers.ts`
- Create: `apps-script/tests/order-handlers.test.ts`

**Interfaces:**
- Consumes: `codes.ts`, `tokens.ts`, `status.ts`, `slug.ts`, `media.ts`, `gift-validation.ts`, `order-validation.ts`, `ratelimit.ts`, `envelope.ts`, tipe `GiftRecord`, `OrderRecord`, `AssetRecord`, `MusicTrackRecord`, `TemplateRecord`.
- Produces:
  - Antarmuka `OrderRepository`, `OrderDriveStore`, `TurnstileVerifier`, `OrderHandlerDeps`
  - `handleCreateOrder(body, deps)`
  - `handleGetOrder(body, deps)`
  - `handleSaveOrder(body, deps)`
  - `handleSubmitOrder(body, deps)`
  - `handleUploadPhoto(body, deps)`
  - `handleDeletePhoto(body, deps)`
  - `handleUploadPaymentProof(body, deps)`
  - `handleTrack(body, deps)`
  - `handleGetPreview(body, deps)`
  - `handleCheckSlugAvailability(body, deps)`

- [ ] **Step 1: Tulis tes gagal (RED) komprehensif di `apps-script/tests/order-handlers.test.ts`**
  - `createOrder`: sukses menghasilkan `{ orderCode, manageToken }` valid, menyimpan `manageTokenHash` (bukan token mentah), menghitung `draftExpiresAt` dari `Settings.draft_days` (default 7), menolak honeypot terisi, menghormati Turnstile opsional (lolos bila tak diset; tolak bila verifikasi gagal), menegakkan rate limit `20/jam` global, menolak `templateId` tidak sah (`sukses`, `anniversary`).
  - `getOrder`: sukses dengan `orderCode + token`, tidak pernah mengembalikan `manageTokenHash`/`passwordHash`/`passwordSalt`/`paymentProofFileId`, menolak token salah (`FORBIDDEN`), menolak kode demo `TW-DEMO0001`/`TW-DEMO0002`, menolak draf expired (`EXPIRED`), menolak `deleted` (`NOT_FOUND`).
  - `saveOrder`: simpan parsial konten/tema/musik/slug/password+hint, mempertahankan password lama bila tidak dikirim, menghapus password bila `clearPassword: true`, mengizinkan menghapus/mengosongkan `customSlug` (`""`) tanpa error duplikat, menolak `assetId` asing, menolak `customSlug` bentrok dengan order lain maupun slug demo (`demo-sari-bimo`, `demo-sari-kunci`) sambil mengizinkan slug milik sendiri, menolak edit saat status `in_review`/`active`/`deleted`, serta ketika status sudah `awaiting_payment` wajib memvalidasi ulang kelengkapan konten (`validateBirthdayStoryContent`) + kontak pembeli (`buyerName`, `buyerWhatsapp`) + `theme` + `music.trackId` agar order siap-bayar tidak bisa dikosongkan.
  - `submitOrder`: transisi `draft -> awaiting_payment` & `rejected -> awaiting_payment` via `canTransition`, wajib `acceptedTerms === true`, wajib kontak pembeli + konten penuh valid (`validateBirthdayStoryContent`), mencatat `accepted_terms_at`, menolak transisi ilegal (mis. `in_review -> awaiting_payment` atau `awaiting_payment -> awaiting_payment`).
  - `uploadPhoto` & `deletePhoto`: wajib token valid + status editable, kuota maks 12 foto per order, rate limit `40/jam` per order, tolak magic bytes palsu & MIME tak valid, simpan ke folder order `orders/<orderCode>` & catat `Assets`, `deletePhoto` menolak menghapus aset milik order lain (`NOT_FOUND`) dan membersihkan referensi foto dari `content_json`.
  - `uploadPaymentProof`: hanya boleh dari `awaiting_payment` (`canTransition("awaiting_payment", "in_review")`), melakukan validasi ulang kelengkapan konten (`validateBirthdayStoryContent`), kontak pembeli (`buyerName`, `buyerWhatsapp`), dan `acceptedTermsAt` sebelum transisi ke `in_review`, validasi magic bytes + ukuran, simpan lewat `savePaymentProof` (non-dibagikan), tidak mengembalikan `driveFileId` ke klien.
  - `track`: mengembalikan status & cap waktu saja — **assertion eksplisit tidak mengandung** `content`, `recipient`, `sender`, `buyerName`, `buyerWhatsapp`, `photos`, `photoUrls`, `customSlug`, `publicId`, `rejectReason`; rate limit `10/10m` per kode dan `60/10m` global; menolak kode demo `TW-DEMO0001`/`TW-DEMO0002` secara aman.
  - `getPreview`: wajib `manageToken` valid, mengembalikan konten penuh + `photoUrls` + `theme` + `musicTrack`, tidak menambah `viewCount`, menolak draf expired & order `deleted`.
  - `checkSlugAvailability`: validasi pola & kata terlarang, cek keunikan di `Gifts`, mendukung `excludeOrderCode` hanya jika disertai `token` valid milik order tersebut, rate limit global `60/10m`.
- [ ] **Step 2: Jalankan Vitest dan pastikan gagal (RED)**
  - Run: `npx vitest run tests/order-handlers.test.ts` di `apps-script/`
- [ ] **Step 3: Implementasikan perluasan `OrderRecord` di `handlers.ts` dan seluruh 10 handler di `order-handlers.ts`**
- [ ] **Step 4: Jalankan seluruh suite Vitest Apps Script dan pastikan lulus (GREEN)**
  - Run: `npm run test && npm run typecheck` di `apps-script/`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(apps-script): implement pure phase 2 order handlers with TDD"`

---

### Task 5: Integrasi GAS (`turnstile.ts`, `drive.ts`, `sheets.ts`, `Code.ts`) & Tes Layanan

**Files:**
- Create: `apps-script/src/turnstile.ts`
- Modify: `apps-script/src/drive.ts`
- Modify: `apps-script/src/sheets.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/tests/services.test.ts`

**Interfaces:**
- Consumes: `OrderRepository`, `OrderDriveStore`, `TurnstileVerifier`, dan 10 handler dari `apps-script/src/core/order-handlers.ts`.
- Produces:
  - `verifyTurnstileToken(token: string)` (`turnstile.ts`)
  - `createDriveOrderStore(): OrderDriveStore` (`drive.ts`: `saveOrderPhoto` ke `orders/<orderCode>` dengan `ANYONE_WITH_LINK` `VIEW`; `savePaymentProof` ke `payment-proofs/` dengan `PRIVATE` `NONE`; `removeFilePermanently` via `Drive.Files.remove`)
  - `createSheetsRepository()` diperluas mengimplementasikan `GiftRepository & OrderRepository` dengan `LockService` & batch `getValues`/`setValues`
  - `doPost` di `Code.ts` merutekan 14 action total (`ping`, `getPublicConfig`, `getGift`, `unlock`, `view`, + 10 action Fase 2)

- [ ] **Step 1: Tambah tes layanan gagal (RED) di `apps-script/tests/services.test.ts`**
  - Uji `verifyTurnstileToken`: bypass saat `TURNSTILE_SECRET` kosong, fail-closed saat token kosong/respons `success: false`, sukses saat `UrlFetchApp` mengembalikan `{"success":true}`.
  - Uji `createDriveOrderStore`: `saveOrderPhoto` membuat/memakai `orders/<orderCode>`, memanggil `setSharing(ANYONE_WITH_LINK, VIEW)`; `savePaymentProof` membuat/memakai `payment-proofs/`, memanggil `setSharing(PRIVATE, NONE)` pada folder & file; `removeFilePermanently` memanggil `Drive.Files.remove(fileId)`.
  - Uji `createSheetsRepository`: seluruh operasi tulis (`createOrderWithGift`, `updateOrderAndGift`, `addAssetRecord`, `deleteAssetRecord`, `recordPaymentProofAndSubmitReview`) membungkus `LockService.tryLock` + `releaseLock` dan melemparkan `SERVER_BUSY` bila kunci gagal.
  - Uji routing `doPost` untuk alur end-to-end mock `createOrder` → `saveOrder` → `uploadPhoto` → `getPreview` → `submitOrder` → `uploadPaymentProof` → `track` + `checkSlugAvailability`.
- [ ] **Step 2: Jalankan Vitest dan pastikan tes baru gagal (RED)**
  - Run: `npx vitest run tests/services.test.ts` di `apps-script/`
- [ ] **Step 3: Implementasikan `turnstile.ts`, perluas `drive.ts`, `sheets.ts`, dan `Code.ts`**
- [ ] **Step 4: Jalankan seluruh tes, typecheck, dan esbuild bundle Apps Script**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script/`
  - Expected: semua tes PASS, `tsc` bersih, `dist/Code.js` terbangun bersih.
- [ ] **Step 5: Commit**
  - `git commit -m "feat(apps-script): wire phase 2 sheets, drive, turnstile, and router"`

---

### Task 6: Kontrak `GiftApi`, Utilitas Slug, Kompresi Gambar, & Skema Order Zod Frontend (TDD)

**Files:**
- Modify: `lib/api/types.ts`
- Modify: `lib/api/gas.ts`
- Create: `lib/slug.ts`
- Create: `lib/image.ts`
- Create: `lib/order-schema.ts`
- Create: `tests/slug.test.ts`
- Create: `tests/order-schema.test.ts`

**Interfaces:**
- Consumes: `birthdayStoryContentSchema` (`templates/birthday-story/schema.ts`), `THEME_PRESET_IDS`, `MOTION_STYLES` (`lib/themes.ts`), `browser-image-compression`.
- Produces:
  - Metode Fase 2 pada `GiftApi` (`createOrder`, `getOrder`, `saveOrder`, `submitOrder`, `uploadPhoto`, `deletePhoto`, `uploadPaymentProof`, `track`, `getPreview`, `checkSlugAvailability`) beserta tipe input/outputnya.
  - `lib/slug.ts`: `normalizeSlugInput`, `validateCustomSlug`, `appendRandomSlugSuffix`.
  - `lib/image.ts`: `compressImageForUpload(file: File, kind: "photo" | "payment_proof")`.
  - `lib/order-schema.ts`: `buyerContactSchema`, `orderPasswordSchema`, `customSlugSchema`, `themeConfigSchema`, `orderSubmitSchema`, `normalizeWhatsappNumber`, `formatRupiah`, `buildSaveToWhatsappUrl`, `buildAdminConfirmWhatsappUrl`.

- [ ] **Step 1: Tulis tes gagal (RED) di `tests/slug.test.ts` dan `tests/order-schema.test.ts`**
  - `tests/slug.test.ts`: paritas penuh dengan aturan server (8–40 char, pola, kata terlarang, normalisasi, akhiran acak 4 char).
  - `tests/order-schema.test.ts`: validasi Zod v4 untuk `buyerContactSchema` (normalisasi `08...` -> `628...`), `orderPasswordSchema` (kosong boleh; isi < 4 char ditolak; > 60 char ditolak), `orderSubmitSchema` (wajib `acceptedTerms: true`, konten `birthday-story` valid, tema valid), `formatRupiah(35000)`, `buildSaveToWhatsappUrl` (tautan `https://wa.me/62...` memuat kode order & tautan kelola ter-encode), dan `buildAdminConfirmWhatsappUrl`.
- [ ] **Step 2: Jalankan Vitest frontend dan pastikan gagal (RED)**
  - Run: `npm run test` (via cache exec di Android lokal)
- [ ] **Step 3: Implementasikan `lib/api/types.ts`, `lib/api/gas.ts`, `lib/slug.ts`, `lib/image.ts`, dan `lib/order-schema.ts`**
  - Pastikan `lib/image.ts` memanggil `imageCompression(file, { maxSizeMB: kind === "photo" ? 0.35 : 0.6, maxWidthOrHeight: 1600, useWebWorker: false })` agar stabil di WhatsApp in-app browser dan patuh CSP ketat.
- [ ] **Step 4: Jalankan Vitest & typecheck frontend (GREEN)**
  - Run: `npm run test && npx tsc --noEmit`
- [ ] **Step 5: Commit**
  - `git commit -m "feat(frontend): add phase 2 GiftApi contract, slug/image utils, and Zod order schemas"`

---

### Task 7: `formSteps`, `createEmptyContent`, & `maxPhotos` pada `TemplateDefinition` & `birthdayStoryTemplate` (TDD)

**Files:**
- Modify: `templates/types.ts`
- Modify: `templates/birthday-story/index.ts`
- Modify: `tests/template-registry.test.ts`

**Interfaces:**
- Consumes: `BirthdayStoryContent` (`templates/birthday-story/schema.ts`).
- Produces:
  - `FormFieldType`, `FormFieldDefinition`, `FormStepDefinition` di `templates/types.ts`
  - `formSteps: readonly FormStepDefinition[]`, `createEmptyContent: () => TContent`, `maxPhotos: number` pada `TemplateDefinition<TContent>`
  - Implementasi 6 langkah `formSteps` pada `birthdayStoryTemplate` (`identitas`, `pembuka-kuis`, `surat-penutup`, `foto`, `gaya-musik`, `privasi-kirim`)

- [ ] **Step 1: Tulis tes gagal (RED) di `tests/template-registry.test.ts`**
  - Pastikan `birthdayStoryTemplate.formSteps` berisi 6 langkah dengan ID unik, setiap field memiliki `id`, `name`, `label`, `type` valid, `maxPhotos === 12`, dan `createEmptyContent()` mengembalikan struktur awal `meta.templateId === "birthday-story"` yang aman untuk inisialisasi wizard.
- [ ] **Step 2: Jalankan Vitest frontend dan pastikan gagal (RED)**
- [ ] **Step 3: Perbarui `templates/types.ts` dan `templates/birthday-story/index.ts`**
- [ ] **Step 4: Jalankan Vitest & typecheck frontend (GREEN)**
- [ ] **Step 5: Commit**
  - `git commit -m "feat(templates): add formSteps and empty content factory to birthday-story"`

---

### Task 8: Komponen Input Order (`ThemePicker`, `MusicPicker`, `CustomSlugField`, `TermsSummaryModal`, `PhotoUploader`)

**Files:**
- Create: `components/order/ThemePicker.tsx`
- Create: `components/order/MusicPicker.tsx`
- Create: `components/order/CustomSlugField.tsx`
- Create: `components/order/TermsSummaryModal.tsx`
- Create: `components/order/PhotoUploader.tsx`

**Interfaces:**
- Consumes: `THEME_PRESETS`, `MOTION_CONFIGS` (`lib/themes.ts`), `validateAndNormalizeEmbedUrl` (`lib/embed.ts`), `lib/slug.ts`, `lib/image.ts`, `giftApi` (`lib/api`), `PublicMusicTrack`, `OrderPhotoAsset`.
- Produces: 5 komponen terkontrol, mobile-first (`min-h-[44px]`/`48px`, font input `16px`, kontras WCAG AA di 5 preset `DESIGN.md`, tanpa `dangerouslySetInnerHTML`, tanpa kartu bersarang berlebihan).

- [ ] **Step 1: Bangun `ThemePicker.tsx`**
  - Grid 5 preset resmi dari `THEME_PRESETS` dengan pratinjau warna asli (`bg`, `surface`, `primary`, `accent`) + radio 3 gaya gerak (`Tenang`, `Ceria`, `Sinematik`).
- [ ] **Step 2: Bangun `MusicPicker.tsx`**
  - Mode `none`, `library` (daftar `musicTracks` dari `getPublicConfig`, pratinjau `<audio preload="none">` setelah klik, serta empty state sopan bila library masih kosong), dan `embed` (validasi real-time Spotify/YouTube + feedback provider).
- [ ] **Step 3: Bangun `CustomSlugField.tsx`**
  - Input slug kustom opsional, pratinjau tautan `/g/<slug>`, tombol `"Tambah akhiran acak"` (4 char), tombol `"Cek Ketersediaan"` memanggil `giftApi.checkSlugAvailability` (dengan `excludeOrderCode` + `token` saat mengedit order aktif), dan umpan balik status jelas.
- [ ] **Step 4: Bangun `TermsSummaryModal.tsx`**
  - Dialog aksesibel (`role="dialog"`, `aria-modal="true"`, tutup dengan `Escape` & tombol `×`) memuat ringkasan poin Syarat Layanan & Kebijakan Privasi sesuai `docs/PRD.md` Lampiran A (konten milik sendiri/berizin, larangan pelecehan/foto tanpa izin, hak moderasi admin, masa aktif 1 tahun + masa tenggang 30 hari, keterbukaan foto lewat tautan Google Drive, bukti bayar privat, penghapusan atas permintaan).
- [ ] **Step 5: Bangun `PhotoUploader.tsx`**
  - Pemilih banyak file (`image/jpeg,image/png,image/webp`), antrean unggah **berurutan satu per satu** (kompres via `compressImageForUpload` → panggil `giftApi.uploadPhoto`), indikator progres per item (`Mengompres`, `Mengunggah`, `Tersimpan`, `Gagal`), tombol **Coba Lagi** per item gagal, input caption (`0..80` char), pemilih foto utama polaroid, dan tombol hapus (`giftApi.deletePhoto`).
- [ ] **Step 6: Jalankan `npm run lint && npx tsc --noEmit`**
- [ ] **Step 7: Commit**
  - `git commit -m "feat(order-ui): add theme, music, slug, terms modal, and photo uploader components"`

---

### Task 9: Komponen `DynamicForm` & `Watermark`

**Files:**
- Create: `components/order/DynamicForm.tsx`
- Create: `components/gift/Watermark.tsx`

**Interfaces:**
- Consumes: `TemplateDefinition` (terutama `formSteps`), `ThemePicker`, `MusicPicker`, `CustomSlugField`, `TermsSummaryModal`, `PhotoUploader`, `lib/order-schema.ts`, `giftApi`.
- Produces:
  - `DynamicForm`: props `{ template, mode?: "buyer" | "admin", orderCode, manageToken, initialContent, initialTheme, initialBuyerName, initialBuyerWhatsapp, initialCustomSlug, initialHasPassword, initialPasswordHint, initialPhotos, initialPhotoUrls, musicTracks, priceIdr, orderStatus, onOrderMutated?, onSubmitSuccess }`.
  - `Watermark`: overlay diagonal berulang non-interaktif (`pointer-events-none`, `aria-hidden="true"`) + banner atas tetap `"Preview — Belum Aktif"` dengan tombol kembali ke Tautan Kelola (tanpa tombol bagikan).

- [ ] **Step 1: Bangun `components/order/DynamicForm.tsx`**
  - Render 6 langkah bertahap dari `template.formSteps`, stepper mobile-first (bar progres + indikator langkah `1 dari 6` + navigasi cepat langkah).
  - Editor field dinamis: teks, list baris intro (1–4 baris, izinkan baris jeda kosong), toggle + editor kuis (tambah/hapus pertanyaan maks 5, 2–4 opsi, pilih jawaban benar), toggle + editor surat (tambah/hapus paragraf maks 8 + penghitung total karakter `0/1500`), foto + polaroid index, tema, musik, password + hint + tombol hapus kata sandi (bila sudah ada), custom slug, kontak pembeli, kotak centang syarat + modal ringkasan, serta field honeypot tersembunyi (`aria-hidden`, `tabIndex={-1}`).
  - **Autosave draf:** debounce ~1,8 detik memanggil `giftApi.saveOrder` setiap ada perubahan valid & mencadangkan snapshot form di `localStorage` (`twg_draft_cache_<orderCode>`) agar refresh tidak pernah menghilangkan isian; tampilkan status `"Menyimpan draf..."` / `"Tersimpan otomatis"` / tombol `"Simpan Sekarang"`.
  - Tombol pratinjau cepat (buka `/preview/${orderCode}?t=${manageToken}` di tab baru) bila sudah ada `orderCode`.
  - Di langkah akhir:
    - Bila status `draft` atau `rejected`: validasi penuh dengan `orderSubmitSchema`, lalu panggil `giftApi.submitOrder` → `onSubmitSuccess`.
    - Bila status sudah `awaiting_payment` (sedang edit di `/kelola`): validasi & simpan via `giftApi.saveOrder` dengan konfirmasi jelas.
- [ ] **Step 2: Bangun `components/gift/Watermark.tsx`**
  - Banner atas sticky dengan kontras WCAG AA di 5 preset (`--surface`, `--text`, `--border`) bertuliskan `"Preview — Gift ini belum aktif dan belum dapat dibagikan"`, plus lapisan teks diagonal berulang beropasitas lembut yang tidak mengganggu keterbacaan namun tegas menandai preview.
- [ ] **Step 3: Jalankan `npm run lint && npx tsc --noEmit`**
- [ ] **Step 4: Commit**
  - `git commit -m "feat(order-ui): add DynamicForm with autosave and preview Watermark"`

---

### Task 10: Halaman `/pesan/[templateId]` & `/pesan/sukses`

**Files:**
- Create: `app/pesan/layout.tsx`
- Create: `app/pesan/[templateId]/page.tsx`
- Create: `app/pesan/[templateId]/OrderWizardClient.tsx`
- Create: `app/pesan/sukses/page.tsx`

**Interfaces:**
- Consumes: `getAvailableTemplateIds`, `getTemplate` (`templates/index.ts`), `DynamicForm`, `giftApi`, `buildSaveToWhatsappUrl`, `formatRupiah`.
- Produces:
  - `/pesan/birthday-story` (statis via `generateStaticParams`, `dynamicParams = false`).
  - `/pesan/sukses` (tampil-sekali dari `sessionStorage` key `twg_order_success_once`).

- [ ] **Step 1: Buat `app/pesan/layout.tsx`** (`robots: { index: false, follow: false }`).
- [ ] **Step 2: Buat `app/pesan/[templateId]/page.tsx` & `OrderWizardClient.tsx`**
  - `OrderWizardClient`:
    - Memuat `getPublicConfig()` untuk menampilkan harga paket & daftar musik.
    - Cek `localStorage` (`twg_active_draft_<templateId>`): bila ada `{ orderCode, manageToken }` yang masih aktif di server (`getOrder` sukses & `canEdit`), langsung lanjutkan draf tersebut (tampilkan banner kecil "Melanjutkan draf tersimpan" + opsi "Mulai Draf Baru").
    - Bila belum ada draf aktif: tampilkan layar pembuka ringan / langsung panggil `createOrder` saat pembeli siap memulai (atau otomatis saat halaman dibuka dengan tombol retry bila jaringan sibuk, plus honeypot kosong), simpan `{ orderCode, manageToken }` di `localStorage`.
    - Setelah `submitOrder` berhasil: hapus `twg_active_draft_<templateId>` & cache draf, simpan data sekali-pakai `{ orderCode, manageToken, buyerWhatsapp, priceIdr, draftExpiresAt }` di `sessionStorage`, lalu arahkan ke `/pesan/sukses`.
- [ ] **Step 3: Buat `app/pesan/sukses/page.tsx`**
  - Baca data sekali-pakai dari `sessionStorage` saat mount ke state lokal lalu segera hapus key dari `sessionStorage`.
  - Tampilkan:
    - Kode Order (`TW-XXXXXXXX`) + tombol Salin (dengan feedback `"Tersalin!"`).
    - Tautan Kelola rahasia (`/kelola/${orderCode}?t=${manageToken}`) + peringatan jelas bahwa tautan hanya ditampilkan **sekali** + tombol Salin Tautan.
    - Tombol utama **"Simpan ke WhatsApp saya"** (`wa.me` ke nomor pembeli sendiri).
    - Tombol **"Lanjut ke Pembayaran & Kelola"** (`/kelola/${orderCode}?t=${manageToken}`) dan **"Lihat Preview"** (`/preview/${orderCode}?t=${manageToken}`).
    - Layar kosong/status ramah bila halaman diakses langsung atau dimuat ulang setelah sesi sekali-tampil habis (arahkan ke `/lacak` atau buat order baru).
- [ ] **Step 4: Jalankan `npm run lint && npx tsc --noEmit`**
- [ ] **Step 5: Commit**
  - `git commit -m "feat(pages): add /pesan/[templateId] wizard and one-time /pesan/sukses page"`

---

### Task 11: Halaman `/kelola` & `/preview`

**Files:**
- Create: `app/kelola/layout.tsx`
- Modify: `app/kelola/page.tsx`
- Create: `app/preview/layout.tsx`
- Modify: `app/preview/page.tsx`

**Interfaces:**
- Consumes: `giftApi` (`getOrder`, `getPublicConfig`, `uploadPaymentProof`, `getPreview`), `DynamicForm`, `ThemeProvider`, `SceneRunner`, `MusicPlayer`, `Watermark`, `lib/image.ts`, `lib/order-schema.ts`.
- Produces:
  - `/kelola/[kode]?t=<token>` (via Cloudflare rewrite `/kelola/* -> /kelola`)
  - `/preview/[kode]?t=<token>` (via Cloudflare rewrite `/preview/* -> /preview`)

- [ ] **Step 1: Buat `app/kelola/layout.tsx` & implementasikan `app/kelola/page.tsx`**
  - `noindex, nofollow` pada `layout.tsx`.
  - Parse `orderCode` dari `window.location.pathname` (`/kelola/TW-...`) dan `t` dari `window.location.search` via `useSyncExternalStore`.
  - Layar kosong/fallback ramah jika kode atau token belum ada (penjelasan Tautan Kelola + tautan ke `/lacak`).
  - Muat `getOrder` + `getPublicConfig` secara paralel dengan layar pemuatan bertema.
  - Tampilkan badge status Bahasa Indonesia, batas waktu draf (`draftExpiresAt`), alasan penolakan (`rejectReason` bila `rejected`), dan 2 tab:
    - **Pembayaran & Status**: nominal paket (`formatRupiah(priceIdr)`), gambar QRIS (`qrisUrl` jika terisi, dengan handler `onError` untuk fallback panel ramah bila placeholder/CSP gagal dimuat), `payInstructions`, tombol Konfirmasi WA Admin (`buildAdminConfirmWhatsappUrl`), unggah bukti bayar (kompres via `compressImageForUpload(file, "payment_proof")` → `giftApi.uploadPaymentProof` → perbarui UI ke status `in_review`), tombol buka `/preview/${orderCode}?t=${token}`, dan tombol `/lacak/${orderCode}`.
    - **Edit Isi Gift**: tersedia selama `canEdit === true`, merender `DynamicForm` dengan seluruh data dari `getOrder` dan autosave aktif.
- [ ] **Step 2: Buat `app/preview/layout.tsx` & implementasikan `app/preview/page.tsx`**
  - `noindex, nofollow` pada `layout.tsx`.
  - Parse `orderCode` & `?t=` via `useSyncExternalStore`.
  - Muat `giftApi.getPreview({ orderCode, token })`.
  - Validasi konten via `template.contentSchema.safeParse(preview.content)`: bila draf belum lengkap, tampilkan layar status informatif dengan tombol kembali melengkapi di `/kelola`.
  - Bila valid: render `<ThemeProvider theme={preview.theme}>` + `<Watermark ... />` + `<SceneRunner ... />` + `<MusicPlayer ... />`. **TIDAK** memanggil `giftApi.view` dan **TIDAK** menampilkan tombol bagikan.
- [ ] **Step 3: Jalankan `npm run lint && npx tsc --noEmit`**
- [ ] **Step 4: Commit**
  - `git commit -m "feat(pages): implement /kelola management and watermarked /preview pages"`

---

### Task 12: Halaman `/lacak`, Pembaruan `public/_headers`, & Tautan Beranda Placeholder

**Files:**
- Create: `app/lacak/layout.tsx`
- Modify: `app/lacak/page.tsx`
- Modify: `public/_headers`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `giftApi.track`, `ThemeProvider`.
- Produces:
  - `/lacak` & `/lacak/[kode]` (status order saja tanpa konten, `noindex`)
  - Header `X-Robots-Tag: noindex, nofollow` untuk `/pesan` dan `/pesan/*` di `public/_headers`

- [ ] **Step 1: Buat `app/lacak/layout.tsx` & implementasikan `app/lacak/page.tsx`**
  - `noindex, nofollow` pada `layout.tsx`.
  - Baca `orderCode` awal dari `window.location.pathname` (`/lacak/TW-...`) bila ada; sediakan input pencarian Kode Order (`placeholder="Contoh: TW-ABCD2345"`, uppercase otomatis, tombol `"Lacak Status"`).
  - Tampilkan kartu status & tahapan perjalanan order (Draf → Menunggu Pembayaran → Sedang Ditinjau Admin → Aktif) + tanggal pembaruan.
  - Penanganan status khusus: `rejected` (arahkan ke Tautan Kelola), `expired`, `isSuspended`, serta error `INVALID_INPUT`, `NOT_FOUND`, `RATE_LIMITED`.
  - **Pastikan 0 konten gift** dirender atau diminta di halaman ini.
- [ ] **Step 2: Perbarui `public/_headers` dan `app/page.tsx`**
  - Tambah blok `/pesan` dan `/pesan/*` dengan `X-Robots-Tag: noindex, nofollow` di `public/_headers`.
  - Di `app/page.tsx`, tambah tombol sekunder menuju `/pesan/birthday-story` ("Pesan Birthday Story") dan tautan menuju `/lacak` ("Lacak Order") tanpa membangun landing penuh Fase 5.
- [ ] **Step 3: Jalankan `npm run lint && npx tsc --noEmit`**
- [ ] **Step 4: Commit**
  - `git commit -m "feat(pages): implement status-only /lacak page and noindex headers for /pesan"`

---

### Task 13: Evaluasi & Poles UI dengan `impeccable` (`onboard` & `audit`)

**Files:**
- Modify: file UI di `components/order/`, `components/gift/Watermark.tsx`, `app/pesan/`, `app/kelola/`, `app/preview/`, `app/lacak/` sesuai temuan audit.

- [ ] **Step 1: Baca skill `impeccable`** (`/data/user/0/com.agy/files/.gemini/config/plugins/impeccable/skills/impeccable/SKILL.md`) dan referensi untuk `onboard` & `audit`.
- [ ] **Step 2: Jalankan evaluasi `impeccable onboard`** pada wizard `/pesan/[templateId]` (`DynamicForm`, `PhotoUploader`, `MusicPicker`) serta layar kosong/status (`/pesan/sukses`, `/kelola`, `/lacak`, `/preview`).
- [ ] **Step 3: Jalankan evaluasi `impeccable audit`** untuk aksesibilitas (label input, `aria-live`, fokus modal/stepper, kontras WCAG AA, target sentuh `>= 44×44px`, font input `>= 16px`, responsif mobile `360–430px`, `prefers-reduced-motion`).
- [ ] **Step 4: Terapkan perbaikan temuan relevan** dengan tetap merujuk penuh pada 5 preset tema `DESIGN.md` / `docs/TEMPLATES.md` §4 (jangan memperkenalkan warna di luar 5 preset atau font CDN).
- [ ] **Step 5: Jalankan `npm run lint && npx tsc --noEmit && npm run test` & commit**
  - `git commit -m "polish(ui): apply impeccable onboard and audit improvements for phase 2"`

---

### Task 14: Gerbang Verifikasi Penuh (`verification-before-completion`) & Uji Build/Live

**Files:**
- Verifikasi lintas `apps-script/` dan root frontend.

- [ ] **Step 1: Jalankan gerbang Apps Script**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script/`
  - Tampilkan seluruh keluaran perintah.
- [ ] **Step 2: Jalankan gerbang Frontend**
  - Run (via `$HOME/.cache/temu_gift-exec` pada Android lokal): `npm run lint && npx tsc --noEmit && npm run test && npm run build` (`--webpack`).
  - Tampilkan seluruh keluaran perintah.
- [ ] **Step 3: Verifikasi artefak `out/` (termasuk penutupan `docs/DECISIONS.md` #3)**
  - Pastikan `out/pesan/sukses.html`, `out/pesan/birthday-story.html`, `out/kelola.html`, `out/preview.html`, `out/lacak.html` seluruhnya ada tanpa konflik.
  - Verifikasi `grep` atas `out/`: **0 URL Google Fonts CDN**, **0 script/CSS CDN eksternal**, **0 GSAP**, **0 data pribadi nyata**.
- [ ] **Step 4: Konfirmasi `clasp push` & uji integrasi / deploy live Apps Script**
  - **WAJIB konfirmasi ke pengguna terlebih dahulu** sebelum menjalankan `clasp push`. Bila diizinkan dan diminta pengguna: `clasp push`, uji alur nyata `createOrder` → `saveOrder` → `uploadPhoto` → `getPreview` → `submitOrder` → `uploadPaymentProof` → `track` + cek `payment-proofs/` tidak publik di Drive + bersihkan data uji, lalu catat hasilnya di `docs/DECISIONS.md`. Bila ditunda/belum dijalankan, catat eksplisit di daftar "belum bisa diuji".

---

### Task 15: Review Kode, Audit Keamanan, Penutupan Branch, & Handoff Fase 2

**Files:**
- Modify: `docs/DECISIONS.md`
- Create: `docs/handoff/fase-2.md`

- [ ] **Step 1: Jalankan `requesting-code-review`** pada seluruh diff Fase 2; tangani temuan dengan `receiving-code-review` (verifikasi teknis sebelum menerapkan perubahan) dan jalankan ulang seluruh gerbang verifikasi jika ada perbaikan.
- [ ] **Step 2: Jalankan Audit Keamanan read-only** (`docs/ANTIGRAVITY_PROMPTS.md` §D): periksa semua action Apps Script (validasi input, perbandingan token waktu-konstan, lompatan status/`canTransition`, isolasi gift terkunci, folder `payment-proofs` tidak dibagikan, `LockService`, rate limit, rahasia di bundel frontend). Tangani temuan kritis/tinggi bila ada dan verifikasi ulang.
- [ ] **Step 3: Perbarui `docs/DECISIONS.md`** dengan keputusan teknis Fase 2 (penutupan #3 konflik rute `/pesan/sukses`, kebijakan Turnstile vs CSP ketat, isolasi draf dengan `public_id` kosong, hasil uji).
- [ ] **Step 4: Jalankan `finishing-a-development-branch`** (berikan opsi integrasi branch ke pengguna — **JANGAN** merge/push sendiri).
- [ ] **Step 5: Tulis handoff** menggunakan skill `handoff` (`/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md`) ke `docs/handoff/fase-2.md` dan laporkan butir (a)–(f) sesuai `docs/SKILLS_WORKFLOW.md` §4.3.
