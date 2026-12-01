# Rencana Implementasi Fase 3 — Admin di Sheet, Tanda Tangan Admin (`?a=`), Cron Harian, Rekonsiliasi Drive, & Laporan

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:subagent-driven-development` (disarankan bila subagent tersedia) atau `superpowers:executing-plans` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk seluruh logika murni di `apps-script/src/core/` (hardening rate limit, tanda tangan admin `?a=`, aksi admin, cron idempoten/batch, rekonsiliasi Drive, action `report`), WAJIB memakai `superpowers:test-driven-development` (tes merah dulu → implementasi minimal → tes hijau). Bila menemukan bug/tes gagal, gunakan `superpowers:systematic-debugging`. Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Menutup tindak lanjut keamanan & minor dari Fase 2 (`[MED-1]` dan hardening `drive.ts`), membangun panel admin operasional lengkap di Google Sheet (menu **"Temu Waktu"** beserta `Audit` & `canTransition`), mengaktifkan tanda tangan admin (`?a=`, `ADMIN_SECRET`) untuk `admin_preview_link` dan mode edit admin pada `/preview` & `/kelola` (`DynamicForm mode="admin"`), menyediakan cron harian idempoten/batch (`runDailyMaintenance`) + installer trigger + skrip rekonsiliasi file Drive yatim, memastikan pembacaan penuh `Settings` & `Music` di `getPublicConfig` serta akurasi penghitung dibuka di `Gifts`, dan menambahkan action `report` beserta tombol kecil `"Laporkan"` di `/g`.

**Architecture:** Seluruh logika bisnis dan keamanan Fase 3 dipisah menjadi modul fungsi murni bebas-Node/bebas-GAS di `apps-script/src/core/` (`ratelimit.ts`, `tokens.ts`, `order-handlers.ts`, `admin-actions.ts`, `cron-logic.ts`, `reconcile.ts`, `report-handler.ts`) dengan dependency injection agar teruji tuntas lewat Vitest sebelum dibundel `esbuild` ke `apps-script/dist/Code.js`. Lapisan GAS tipis (`auth.ts`, `drive.ts`, `sheets.ts`, `admin.ts`, `cron.ts`, `Code.ts`) menangani `PropertiesService`, `LockService`, `SpreadsheetApp.getUi()`, `ScriptApp` trigger, dan `Drive.Files.remove`, dengan semua fungsi global menu/trigger didaftarkan di footer `apps-script/build.mjs`. Tautan bukti bayar pada kolom `payment_proof_file_id` di tab `Orders` menggunakan `SpreadsheetApp.newRichTextValue()` ber-URL `https://drive.google.com/file/d/<id>/view` sehingga langsung dapat diklik admin tanpa mengubah skema 18 kolom `Orders` maupun merusak pembacaan ID mentah `getValues()`. Di frontend Next.js 16 static export (`output: 'export'`, `trailingSlash: false`), `/preview` dan `/kelola` membaca parameter `?a=` (selain `?t=`) melalui `useSyncExternalStore` dan mengoper `adminSig` ke `GiftApi` + `DynamicForm mode="admin"`, sementara `/g` memasang komponen `ReportDialog` kecil yang tidak mengganggu.

**Tech Stack:** Google Apps Script V8 (`@google/clasp` 3.4.1, `esbuild`, Drive Advanced Service v2, `LockService`, `CacheService`, `ScriptApp`), Vitest (backend & frontend), Next.js 16.4.6 (`output: 'export'`, `trailingSlash: false`), React 19, TypeScript 5.9, Tailwind CSS v4, Zod v4, `lucide-react`.

**Spec:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-2.md`, `docs/PRD.md` (Modul D, Modul F, FR-G2, FR-G3), `docs/ARCHITECTURE.md` (§4, §5, §6, §7, §10), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 3 & §D), `docs/SKILLS_WORKFLOW.md` (§3).

---

## Global Constraints

- **Lingkup ketat Fase 3 SAJA:** JANGAN menambah notifikasi otomatis (email/WA bot), analytics pihak ketiga, web admin terpisah, template `anniversary`, template `greeting-lite`, halaman landing lengkap, atau fitur Fase 5 lainnya.
- **Status `[MED-2]` dari `docs/handoff/fase-2.md`:** Penundaan `createOrder` auto-mount pada `/pesan/birthday-story` + pemasangan widget Turnstile frontend + whitelist CSP `https://challenges.cloudflare.com` tetap dijadwalkan di **Fase 5** (pra-rilis). JANGAN melompat ke Fase 5; cukup catat status penundaannya di `docs/DECISIONS.md` dan `docs/handoff/fase-3.md`.
- **Skema 8 tab Sheets terkunci (`docs/ARCHITECTURE.md` §4):** Jangan mengubah nama/jumlah kolom pada `SHEET_SCHEMAS` agar `setupDatabase()` tetap `verified` tanpa `header_mismatch`.
- **Keamanan endpoint publik & rahasia:**
  - `ADMIN_SECRET` dibaca hanya dari Script Property Apps Script (`>= 16` karakter, tanpa fallback hardcoded); perbandingan selalu waktu-konstan (`timingSafeEqual`); `ADMIN_SECRET` TIDAK PERNAH muncul di frontend, `.env`, atau respons API.
  - Semua transisi status WAJIB melalui `canTransition(from, to)`.
  - Semua penulisan ke Google Sheets dibungkus `LockService.getScriptLock()` (`tryLock`) dan baca/tulis dalam batch (`getValues`/`setValues`).
  - Semua input teks dari pengguna (`note` laporan, alasan tolak, dll.) diamankan terhadap Google Sheets Formula Injection (`hasFormulaTriggerPrefix` + `sanitizeCellForSheet`).
  - Hapus permanen WAJIB memakai `Drive.Files.remove` (Drive Advanced Service v2) dengan guard `typeof Drive === "undefined"`, menghapus file foto + bukti bayar lebih dulu sebelum folder order, dan mengosongkan seluruh PII serta konten di `Orders`/`Gifts` (`-> deleted`).
  - Di `apps-script/src/core/`, DILARANG memakai `node:crypto`, `Buffer`, `atob`/`btoa`, `crypto.getRandomValues`, atau `new URL()`.
- **Global wrapper GAS (`apps-script/build.mjs`):** Setiap fungsi yang dipanggil menu Google Sheet (`onOpen`, `admin*`), time-driven trigger (`runDailyMaintenance`), atau editor (`installOrCheckDailyCronTrigger`, `runDriveReconciliationCheck`, `cleanupOrphanDriveFiles`) WAJIB diekspor dari `Code.ts` dan didaftarkan di `footer.js` pada `apps-script/build.mjs`.
- **Frontend Next.js 16 static export:** `output: 'export'`, `trailingSlash: false`, `images: { unoptimized: true }`. Tidak ada `dangerouslySetInnerHTML`, tidak ada script/CSS/font dari CDN, tautan rute rewrite (`/preview/*`, `/kelola/*`, `/lacak/*`) menggunakan `<a href=...>` (bukan `<Link>`), baca `window.location` lewat `useSyncExternalStore`, patuhi `prefers-reduced-motion`, target sentuh `>= 44×44px`, font input `>= 16px`, kontras WCAG AA `>= 4,5:1` di 5 preset tema `DESIGN.md`, seluruh teks UI dalam Bahasa Indonesia sesuai `CONTEXT.md`.
- **Catatan lingkungan Android lokal (FUSE `noexec`):** Jalankan `npm run test`, `npm run typecheck`, `npm run build`, `npm run lint`, dan `next build --webpack` melalui cache f2fs `$HOME/.cache/temu_gift-exec` (lihat `docs/DECISIONS.md`).
- **Pemetaan skill:** Tidak memakai paket `antislop` dan tidak memakai `tdd` mattpocock. Checkpoint akhir wajib menjalankan Audit Keamanan read-only (`docs/ANTIGRAVITY_PROMPTS.md` §D) dan `improve-codebase-architecture` sebelum `finishing-a-development-branch` dan `handoff`.
- **4 Catatan Teknis Mengikat (Tambahan Pemilik):**
  1. **Tanpa `LockService` bersarang:** Jangan pernah memanggil `cache.withLock` di dalam `sheets.ts` `withScriptLock` (harus selalu berurutan/terpisah, bukan bersarang) agar `releaseLock()` tidak melepas kunci lebih awal di runtime GAS.
  2. **`onOpen()` murni UI:** `onOpen()` di `apps-script/src/admin.ts` HANYA membangun menu UI `SpreadsheetApp.getUi()` tanpa memanggil `PropertiesService`, `DriveApp`, `Session`, atau `LockService` (agar simple trigger tidak gagal sebelum otorisasi); wajib teruji di `services.test.ts` saat global tersebut `undefined`.
  3. **Validasi skema `SITE_URL` & urutan `RichTextValue` dalam `withScriptLock`:** `SITE_URL` hanya menerima skema `https://` atau `http://` saat membangun `admin_preview_link`/`adminManageLink` (fallback aman ke `""`), dan penulisan `RichTextValue` pada `payment_proof_file_id` dilakukan di dalam `withScriptLock` segera setelah `setValues`.
  4. **Proteksi folder inti Drive & konfirmasi pra-`clasp push`:** `reconcileOrphanDriveFilesCore` & `listDriveInventoryForReconciliation` TIDAK BOLEH pernah menargetkan folder root `Temu Waktu Gift` (atau `DRIVE_ROOT_FOLDER_ID`), `orders`, atau `payment-proofs` untuk dihapus; serta WAJIB konfirmasi ke pemilik dulu sebelum `clasp push` agar pemilik mengisi `ADMIN_SECRET` dan `SITE_URL` di Script Properties.

---

## Peta Struktur File Fase 3

| File | Aksi | Tanggung Jawab |
|---|---|---|
| `apps-script/src/core/ratelimit.ts` | Modify | Tambah `CacheStore.withLock`, `RateLimitRule.atomic`, `isRateLimited` (read-only peek), serta konstanta rate limit baru (`ORDER_AUTH_FAIL_RATE_LIMIT`, `ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT`, `SAVE_ORDER_RATE_LIMIT`, `VIEW_PER_GIFT_RATE_LIMIT`, `VIEW_GLOBAL_RATE_LIMIT`, `REPORT_GLOBAL_RATE_LIMIT`, `REPORT_PER_GIFT_RATE_LIMIT`) |
| `apps-script/src/core/handlers.ts` | Modify | Terapkan `atomic: true` pada `handleUnlock`, rate limit per-gift & global pada `handleView`, serta tambah tipe `AuditEntry` & `ReportRecord` |
| `apps-script/src/core/tokens.ts` | Modify | Tambah `MIN_ADMIN_SECRET_LENGTH`, `assertValidAdminSecret`, `createAdminSignature`, `verifyAdminSignature`, `buildAdminPreviewLink`, `buildAdminManageLink`, `buildDriveFileLink` |
| `apps-script/src/core/order-handlers.ts` | Modify | Rate limit atomik `createOrder`, rate limit kegagalan auth pada `authorizeOrderAccess`, rate limit `handleSaveOrder`, dukungan autentikasi `?a=` (`adminSig`) pada `getPreview`, `getOrder`, `saveOrder`, `uploadPhoto`, `deletePhoto`, `checkSlugAvailability`, penulisan `adminPreviewLink`, serta pencatatan audit edit admin |
| `apps-script/src/core/admin-actions.ts` | Create | Logika murni 6 aksi admin (`approveOrder`, `rejectOrder`, `extendOrder`, `toggleSuspendOrder`, `permanentlyDeleteOrder`, `createTestOrder`), `normalizeAdminEmail`, `resolveOrderCodeFromSheetSelection`, `AdminRepository`, semua lewat `canTransition` + `Audit` |
| `apps-script/src/core/cron-logic.ts` | Create | Logika murni `runDailyMaintenanceCore` (3 langkah FR-F1, idempoten, batas batch & batas waktu `< 5 menit`, isolasi error per order, ringkasan ke `Audit`) |
| `apps-script/src/core/reconcile.ts` | Create | Logika murni `findOrphanDriveEntries` & `reconcileOrphanDriveFilesCore` (membandingkan inventaris `orders/` & `payment-proofs/` terhadap `Orders` & `Assets` aktif, mode `dryRun` dan `cleanup`) |
| `apps-script/src/core/report-handler.ts` | Create | Logika murni `handleReport` (validasi `publicId`, enum `reason`, `note` anti-formula-injection, honeypot, Turnstile opsional, rate limit atomik 20/jam global + 5/jam per gift, tulis tab `Reports`) |
| `apps-script/src/auth.ts` | Modify | Tambah `getAdminSecret()`, `getOptionalAdminSecret()`, `getOptionalSiteUrl()` dari Script Properties |
| `apps-script/src/drive.ts` | Modify | Guard `typeof Drive === "undefined"` di `removeFilePermanently`, filter `!candidate.isTrashed()` pada lookup folder root & child, tambah `listDriveInventoryForReconciliation()` (read-only) |
| `apps-script/src/sheets.ts` | Modify | Perluas `createSheetsRepository()` dengan `findAllAssetsByOrderCode`, `deleteAssetsByOrderCode`, `appendAuditEntry`, `listAllOrders`, `listAllGifts`, `listAllAssets`, `addReportRecord`, `findReportById`, `updateReportStatus`, serta tulis RichText hyperlink Drive privat pada kolom `payment_proof_file_id` di `Orders` |
| `apps-script/src/admin.ts` | Create | Menu `onOpen` **"Temu Waktu"** (Setujui, Tolak + prompt alasan, Perpanjang + prompt hari, Tangguhkan/Aktifkan kembali termasuk dari tab `Reports`, Hapus permanen + konfirmasi ganda, Buat kode pengujian, Pasang/Periksa Trigger Cron Harian, Rekonsiliasi File Drive Yatim) + pembacaan email admin aman |
| `apps-script/src/cron.ts` | Create | Fungsi global `runDailyMaintenance`, `installOrCheckDailyCronTrigger` (idempoten & deduplikasi trigger), `runDriveReconciliationCheck` (dry-run), dan `cleanupOrphanDriveFiles` (editor-only) |
| `apps-script/src/Code.ts` & `apps-script/build.mjs` | Modify | `CacheStore.withLock` memakai `LockService` singkat (3 dtk), `phase: 3`, routing action `report`, `getAdminSecret`/`siteBaseUrl` pada `OrderHandlerDeps`, ekspor + footer global semua fungsi menu & cron |
| `apps-script/tests/*.test.ts` | Create/Modify | Tes TDD Vitest untuk `ratelimit`, `tokens`, `handlers`, `order-handlers`, `admin-actions`, `cron-logic`, `reconcile`, `report-handler`, dan `services` |
| `lib/api/types.ts` & `lib/api/gas.ts` | Modify | Tambah `adminSig?: string` pada input order/preview/photo/slug, `accessMode?: "buyer" \| "admin"`, serta `ReportReason`, `ReportInput`, `ReportResult`, dan `report()` pada `GiftApi` |
| `components/gift/Watermark.tsx` | Modify | Tambah prop `mode?: "buyer" \| "admin"` & `status?: string` (label Mode Admin + tombol "Edit Order (Mode Admin)") |
| `components/order/PhotoUploader.tsx`, `CustomSlugField.tsx`, `DynamicForm.tsx` | Modify | Dukung `adminSig?: string` di samping `manageToken?: string`, link `/preview/<kode>?a=` di mode admin, validasi mode admin tanpa terblokir kontak pembeli kosong |
| `app/preview/page.tsx` & `app/kelola/page.tsx` | Modify | Baca parameter `?a=` (selain `?t=`), autentikasi `adminSig`, banner & tab default Mode Admin (`DynamicForm mode="admin"`), sembunyikan unggah bukti bayar di mode admin |
| `components/gift/ReportDialog.tsx` & `app/g/page.tsx` | Create/Modify | Tombol kecil `"Laporkan"` tidak mengganggu (hanya di `/g`, tidak di `/demo` atau `/preview`) + modal dialog aksesibel ber-tema memanggil `giftApi.report`, serta filter bot crawler aman di `/g` |
| `tests/*.test.ts` | Create/Modify | Tes Vitest frontend untuk `lib/api/gas.ts` (dukungan `adminSig` & `report`) dan validasi form laporan |
| `.env.example`, `docs/DECISIONS.md`, `docs/handoff/fase-3.md` | Modify/Create | Dokumentasi `SITE_URL` opsional, keputusan Fase 3 + hasil audit keamanan & arsitektur, dan handoff Fase 3 |

---

## Rincian Tugas (Task-by-Task)

### Task 0: Tindak Lanjut Keamanan `[MED-1]` & Hardening `drive.ts` (TDD)

**Files:**
- Modify: `apps-script/src/core/ratelimit.ts`
- Modify: `apps-script/src/core/handlers.ts`
- Modify: `apps-script/src/core/order-handlers.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/src/drive.ts`
- Test: `apps-script/tests/ratelimit.test.ts`, `apps-script/tests/handlers.test.ts`, `apps-script/tests/order-handlers.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Produces in `apps-script/src/core/ratelimit.ts`:
  - `CacheStore`: `{ get(key: string): string | null; put(key: string, value: string, expirationInSeconds: number): void; withLock?: <T>(fn: () => T) => T }`
  - `RateLimitRule`: `{ key: string; limit: number; windowSec: number; atomic?: boolean }`
  - `isRateLimited(store: CacheStore, rule: RateLimitRule, nowMs?: number): RateLimitResult` (read-only peek tanpa menaikkan penghitung)
  - Konstanta: `ORDER_AUTH_FAIL_RATE_LIMIT = { limit: 15, windowSec: 15 * 60 }`, `ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT = { limit: 120, windowSec: 15 * 60 }`, `SAVE_ORDER_RATE_LIMIT = { limit: 90, windowSec: 10 * 60 }`, `VIEW_PER_GIFT_RATE_LIMIT = { limit: 120, windowSec: 10 * 60 }`, `VIEW_GLOBAL_RATE_LIMIT = { limit: 600, windowSec: 10 * 60 }`, `REPORT_GLOBAL_RATE_LIMIT = { limit: 20, windowSec: 60 * 60 }`, `REPORT_PER_GIFT_RATE_LIMIT = { limit: 5, windowSec: 60 * 60 }`.

- [ ] **Step 1: Tulis tes merah untuk rate limit atomik, `isRateLimited`, auth-fail limit, view/save limit, dan guard `drive.ts`**
  - Di `apps-script/tests/ratelimit.test.ts`:
    - Uji `checkAndConsumeRateLimit` dengan `atomic: true` memanggil `store.withLock` tepat 1 kali, sedangkan tanpa `atomic` tidak memanggil `withLock`.
    - Uji `isRateLimited` tidak mengubah nilai di cache (peek saja), mengembalikan `allowed: true` saat belum penuh, dan `allowed: false` + `retryAfterSec >= 1` saat count `>= limit` dalam jendela aktif.
  - Di `apps-script/tests/handlers.test.ts`:
    - Uji `handleUnlock` menggunakan rate limit atomik (`withLock` dipanggil) dan jika `withLock` melempar `SERVER_BUSY` error tetap diteruskan.
    - Uji `handleView` menolak dengan `RATE_LIMITED` ketika melewati `VIEW_PER_GIFT_RATE_LIMIT` (meski `viewerKey` berbeda-beda) maupun `VIEW_GLOBAL_RATE_LIMIT`.
  - Di `apps-script/tests/order-handlers.test.ts`:
    - Uji `handleCreateOrder` memanggil `cache.withLock` untuk rate limit globalnya.
    - Uji kegagalan token di `authorizeOrderAccess` (`getOrder`/`saveOrder`/`getPreview`) setelah 15 kali gagal pada `orderCode` yang sama mengembalikan `RATE_LIMITED` tanpa membaca repo lagi, sementara panggilan valid sebelum limit tercapai tidak menambah penghitung gagal.
    - Uji `handleSaveOrder` menolak dengan `RATE_LIMITED` setelah melampaui `SAVE_ORDER_RATE_LIMIT` (90/10 menit per order).
  - Di `apps-script/tests/services.test.ts`:
    - Uji `removeFilePermanently` saat `globalThis.Drive` di-`delete` (undeclared) melempar `Error("Drive Advanced Service belum aktif.")` dan BUKAN `ReferenceError`.
    - Uji `getOrCreateRootFolder` dan `getOrCreateChildFolder` melewati folder berstatus `isTrashed() === true` lalu memilih folder aktif atau membuat folder baru.
    - Uji `createGasCacheStore().withLock` di `Code.ts` menggunakan `LockService.getScriptLock().tryLock(3_000)` + `releaseLock()`, dan mengembalikan `SERVER_BUSY` jika gagal memperoleh lock.

- [ ] **Step 2: Jalankan tes dan verifikasi semua tes baru GAGAL (merah)**
  - Run: `npm run test` di direktori `apps-script` (via `$HOME/.cache/temu_gift-exec/apps-script`).
  - Expected: FAIL pada tes baru.

- [ ] **Step 3: Implementasikan perbaikan minimal pada `ratelimit.ts`, `handlers.ts`, `order-handlers.ts`, `Code.ts`, dan `drive.ts`**
  - `apps-script/src/core/ratelimit.ts`:
    - Tambah `withLock?: <T>(fn: () => T) => T` pada `CacheStore`, `atomic?: boolean` pada `RateLimitRule`.
    - Di `checkAndConsumeRateLimit`: jalankan blok baca-hitung-tulis di dalam `store.withLock(() => ...)` bila `rule.atomic && typeof store.withLock === "function"`.
    - Tambah `isRateLimited(store, rule, nowMs)` (hanya membaca dan mengevaluasi tanpa `store.put`).
    - Tambah konstanta `ORDER_AUTH_FAIL_RATE_LIMIT`, `ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT`, `SAVE_ORDER_RATE_LIMIT`, `VIEW_PER_GIFT_RATE_LIMIT`, `VIEW_GLOBAL_RATE_LIMIT`, `REPORT_GLOBAL_RATE_LIMIT`, `REPORT_PER_GIFT_RATE_LIMIT`.
  - `apps-script/src/core/handlers.ts`:
    - Di `handleUnlock`: passing `atomic: true` pada `checkAndConsumeRateLimit`.
    - Di `handleView`: cek `VIEW_PER_GIFT_RATE_LIMIT` (`view_rl:${publicId}`) dan `VIEW_GLOBAL_RATE_LIMIT` (`view_rl:global`) setelah validasi input dan sebelum membaca Sheet.
  - `apps-script/src/core/order-handlers.ts`:
    - Di `handleCreateOrder`: passing `atomic: true` pada `checkAndConsumeRateLimit`.
    - Di `authorizeOrderAccess`: cek `isRateLimited` untuk `order_auth_fail:${orderCode}` dan `order_auth_fail:global` sebelum verifikasi; saat kredensial kosong/salah/tidak cocok, catat kegagalan via `checkAndConsumeRateLimit` pada kedua kunci tersebut.
    - Di `handleSaveOrder`: cek `SAVE_ORDER_RATE_LIMIT` (`save_order:${order.orderCode}`) setelah otorisasi dan cek status editable.
  - `apps-script/src/Code.ts`:
    - Pada `createGasCacheStore()`, tambahkan `withLock<T>(fn: () => T): T` yang memanggil `LockService.getScriptLock().tryLock(3_000)` -> jika gagal `throw new Error("SERVER_BUSY")`, lalu `finally { lock.releaseLock(); }`.
  - `apps-script/src/drive.ts`:
    - Di `getOrCreateRootFolder` dan `getOrCreateChildFolder`: iterasi `while (existing.hasNext())` dan kembalikan hanya kandidat dengan `typeof candidate.isTrashed !== "function" || !candidate.isTrashed()`.
    - Di `removeFilePermanently`: ubah guard menjadi `if (typeof Drive === "undefined" || !Drive || !Drive.Files || typeof Drive.Files.remove !== "function")`.

- [ ] **Step 4: Jalankan Vitest dan pastikan seluruh tes HIJAU**
  - Run: `npm run test && npm run typecheck` di `apps-script`.
  - Expected: Seluruh tes lama dan baru PASS, `tsc` 0 error.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/ratelimit.ts apps-script/src/core/handlers.ts apps-script/src/core/order-handlers.ts apps-script/src/Code.ts apps-script/src/drive.ts apps-script/tests/`
  - `git commit -m "security(apps-script): atomic rate limits, auth fail throttle, and drive guards"`

---

### Task 1: Tanda Tangan Admin (`?a=`, `ADMIN_SECRET`) & Helper URL Admin (TDD)

**Files:**
- Modify: `apps-script/src/core/tokens.ts`
- Modify: `apps-script/src/auth.ts`
- Test: `apps-script/tests/tokens.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Produces in `apps-script/src/core/tokens.ts`:
  - `MIN_ADMIN_SECRET_LENGTH = 16`
  - `assertValidAdminSecret(secret: string): void`
  - `createAdminSignature(adminSecret: string, orderCode: string): string` (HMAC-SHA256 base64url atas `orderCode.trim().toUpperCase()`)
  - `verifyAdminSignature(adminSecret: string, orderCode: string, signature: string): boolean` (menggunakan `timingSafeEqual`)
  - `buildAdminPreviewLink(siteBaseUrl: string, orderCode: string, adminSig: string): string` (`<base>/preview/<kode>?a=<sig>` atau `/preview/<kode>?a=<sig>` bila `siteBaseUrl` kosong)
  - `buildAdminManageLink(siteBaseUrl: string, orderCode: string, adminSig: string): string`
  - `buildDriveFileLink(driveFileId: string): string` (`https://drive.google.com/file/d/<id>/view` atau `""` bila kosong)
- Produces in `apps-script/src/auth.ts`:
  - `getAdminSecret(): string` (fail-closed, melempar error bila kosong/`< 16` karakter)
  - `getOptionalAdminSecret(): string | null` (mengembalikan `null` bila belum disetel; melempar error bila disetel tetapi `< 16` karakter)
  - `getOptionalSiteUrl(): string` (membaca Script Property `SITE_URL`, trim + hapus trailing slash)

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/tokens.test.ts` & `apps-script/tests/services.test.ts`**
  - Uji `assertValidAdminSecret` menolak string kosong, spasi saja, dan `< 16` karakter.
  - Uji `createAdminSignature` deterministik, normalisasi huruf besar (`tw-abcd2345` == `TW-ABCD2345`), base64url bersih (`^[A-Za-z0-9_-]{43}$`), berbeda untuk `orderCode` atau `adminSecret` berbeda.
  - Uji `verifyAdminSignature` menerima tanda tangan valid, menolak tanda tangan dimodifikasi 1 karakter, panjang berbeda, `orderCode` berbeda, atau string terlalu panjang (`> 256`), memakai `timingSafeEqual`.
  - Uji `buildAdminPreviewLink` & `buildAdminManageLink` dengan `siteBaseUrl` kosong (`"/preview/TW-ABCD2345?a=..."`) maupun berisi URL bertanda `/` di akhir (`"https://gift.example.com/"` -> `"https://gift.example.com/preview/TW-ABCD2345?a=..."`).
  - Uji `buildDriveFileLink("drv_123")` -> `"https://drive.google.com/file/d/drv_123/view"` dan `buildDriveFileLink("")` -> `""`.
  - Di `services.test.ts`: uji `getAdminSecret` membaca `ADMIN_SECRET` tanpa fallback hardcoded, melempar bila kosong/pendek; uji `getOptionalAdminSecret` & `getOptionalSiteUrl`.

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/tokens.test.ts tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan fungsi di `apps-script/src/core/tokens.ts` dan `apps-script/src/auth.ts`**
  - Pastikan nol fallback hardcoded untuk `ADMIN_SECRET`.

- [ ] **Step 4: Jalankan tes dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/tokens.ts apps-script/src/auth.ts apps-script/tests/tokens.test.ts apps-script/tests/services.test.ts`
  - `git commit -m "feat(apps-script): add ADMIN_SECRET HMAC signature and admin link builders"`

---

### Task 2: Autentikasi Mode Admin (`?a=`), Pengisian `admin_preview_link`, & Tautan Bukti Bayar di Backend (TDD)

**Files:**
- Modify: `apps-script/src/core/order-handlers.ts`
- Modify: `apps-script/src/sheets.ts`
- Modify: `apps-script/src/Code.ts`
- Test: `apps-script/tests/order-handlers.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Consumes: `createAdminSignature`, `verifyAdminSignature`, `buildAdminPreviewLink`, `buildDriveFileLink` dari `core/tokens.ts`; `AuditEntry` (didefinisikan di `core/handlers.ts` agar tidak ada circular import!).
- Modifies in `apps-script/src/core/order-handlers.ts`:
  - `OrderHandlerDeps`: tambah opsional `getAdminSecret?: () => string`, `siteBaseUrl?: string`.
  - `OrderRepository`: tambah opsional `appendAuditEntry?(entry: AuditEntry): void` (wajib pada `AdminRepository`, opsional di `OrderRepository` agar mock lama tidak pecah, selalu diisi di `sheets.ts`).
  - `GetOrderData` & `PreviewOrderData`: tambah `accessMode: "buyer" | "admin"`.
  - `authorizeOrderAccess(body, deps, opts?: { allowAdmin?: boolean })`: mengembalikan `{ ok: true; actor: "buyer" | "admin"; order; secret; nowMs }`.
  - Perilaku saat `actor === "admin"`:
    - Diizinkan pada: `getPreview`, `getOrder`, `saveOrder`, `uploadPhoto`, `deletePhoto`, `checkSlugAvailability`.
    - Ditolak (`FORBIDDEN`) pada aksi khusus pembeli: `submitOrder`, `uploadPaymentProof`.
    - Tidak diblokir `isDraftExpired` dan boleh mengakses/mengedit semua status non-`deleted` (`draft`, `awaiting_payment`, `in_review`, `rejected`, `active`, `expired`).
    - Pada `saveOrder` oleh admin: status `awaiting_payment`/`in_review`/`active`/`expired` memvalidasi `content` & `theme` secara ketat (strict), sedangkan `buyerName`/`buyerWhatsapp` divalidasi formatnya jika terisi tetapi tidak memblokir bila kosong (mendukung order uji internal); setiap `saveOrder` admin menulis log `Audit` (`adminEmail: "admin-link"`, `action: "ADMIN_EDIT_ORDER"`).
    - Jika `adminSig` diberikan tetapi `ADMIN_SECRET` belum disetel/tidak valid: fail-closed (`INTERNAL`), NEVER fallback ke buyer atau meloloskan akses.
  - Pengisian `admin_preview_link`:
    - Pada `handleCreateOrder`, `handleSubmitOrder`, `handleUploadPaymentProof`: bila `getAdminSecret` tersedia dan menghasilkan rahasia valid, hitung `adminPreviewLink = buildAdminPreviewLink(deps.siteBaseUrl ?? "", orderCode, createAdminSignature(adminSecret, orderCode))` dan simpan ke kolom `admin_preview_link` di `Orders`.
  - Pada `sheets.ts`: saat menulis kolom `payment_proof_file_id` (kolom 8 di `Orders`, baik di `recordPaymentProofAndSubmitReview` maupun `updateOrderAndGift`), bila nilai non-empty dan `typeof SpreadsheetApp !== "undefined" && typeof SpreadsheetApp.newRichTextValue === "function"`, pasang `RichTextValue` dengan display text = `paymentProofFileId` dan link URL = `buildDriveFileLink(paymentProofFileId)` sehingga langsung dapat diklik admin di Google Sheet tanpa mengubah nilai mentah yang dibaca `getValues()`.

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/order-handlers.test.ts` & `apps-script/tests/services.test.ts`**
  - Uji `createOrder` mengisi `Orders.adminPreviewLink` berformat `/preview/TW-... ?a=<sig>` (dan full URL saat `siteBaseUrl` diisi) tanpa membocorkan `ADMIN_SECRET` atau `adminSig` ke respons pembeli `CreateOrderData`.
  - Uji `getPreview` dengan `adminSig` valid berhasil pada status `in_review`, `active`, `expired`, maupun draf lewat `draftExpiresAt`, mengembalikan `accessMode: "admin"`.
  - Uji `getPreview` dan `getOrder` menolak `adminSig` salah (`FORBIDDEN`) dan menghitungnya sebagai kegagalan auth (`order_auth_fail`).
  - Uji `getPreview` dan `getOrder` fail-closed (`INTERNAL`) saat `adminSig` dikirim tetapi `ADMIN_SECRET` tidak tersedia.
  - Uji `getOrder` dengan `adminSig` pada status `in_review` dan `active` mengembalikan `canEdit: true, accessMode: "admin"`, sedangkan token pembeli `?t=` tetap mengembalikan `canEdit: false, accessMode: "buyer"`.
  - Uji `saveOrder`, `uploadPhoto`, `deletePhoto` dengan `adminSig` berhasil pada status `in_review` dan `active`, serta `saveOrder` admin menulis `Audit` (`ADMIN_EDIT_ORDER`).
  - Uji `submitOrder` dan `uploadPaymentProof` menolak `adminSig` dengan `FORBIDDEN`.
  - Uji `checkSlugAvailability` mendukung `adminSig` untuk `excludeOrderCode`.
  - Uji di `services.test.ts`: `recordPaymentProofAndSubmitReview` memasang `RichTextValue` hyperlink `https://drive.google.com/file/d/<id>/view` pada sel kolom 8 (`payment_proof_file_id`) sambil mempertahankan teks mentah ID di `getValues()`.

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/order-handlers.test.ts tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan perubahan pada `handlers.ts`, `order-handlers.ts`, `sheets.ts`, dan `Code.ts`**
  - Pastikan tidak ada perubahan yang merusak tes Fase 1/2 yang sudah ada.

- [ ] **Step 4: Jalankan seluruh suite tes Apps Script dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/handlers.ts apps-script/src/core/order-handlers.ts apps-script/src/sheets.ts apps-script/src/Code.ts apps-script/tests/`
  - `git commit -m "feat(apps-script): support admin signature (?a=), admin_preview_link, and private Drive proof link"`

---

### Task 3: Logika Murni Aksi Admin di Sheet (`apps-script/src/core/admin-actions.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/admin-actions.ts`
- Test: `apps-script/tests/admin-actions.test.ts`

**Interfaces:**
- Consumes: `canTransition`, `isOrderStatus`, `OrderStatus` (`core/status.ts`); `generateOrderCode`, `generatePublicId`, `generateRandomToken`, `isValidOrderCode`, `RandomBytesFn` (`core/codes.ts`); `hashManageToken`, `createAdminSignature`, `buildAdminPreviewLink`, `buildAdminManageLink` (`core/tokens.ts`); `AuditEntry`, `ReportRecord`, `OrderFullRecord`, `GiftRecord`, `AssetFullRecord`, `DEFAULT_THEME`, `parsePositiveIntSetting` (`core/handlers.ts`); `createDefaultBirthdayStoryDraftContent`, `hasFormulaTriggerPrefix`, `isOrderableTemplateId` (`core/order-validation.ts`).
- Produces in `apps-script/src/core/admin-actions.ts`:
  - `AdminRepository` (kontrak lengkap untuk Sheet admin & cron)
  - `AdminActionDeps`
  - `AdminActionResult<T>`
  - `DEMO_ORDER_CODES` (menolak hapus permanen pada `TW-DEMO0001`/`TW-DEMO0002` agar demo uji tidak terhapus tanpa sengaja)
  - `normalizeAdminEmail(raw: string): string` (fallback `"admin-unknown"` bila kosong)
  - `resolveOrderCodeFromSheetSelection(sheetName: string, rowNumber: number, rowValues: readonly unknown[], repo: Pick<AdminRepository, "findGiftBySlugOrPublicId">): { ok: true; orderCode: string; reportId?: string; sourceTab: "Orders" | "Gifts" | "Reports" } | { ok: false; message: string }`
  - `approveOrder(orderCode: string, deps: AdminActionDeps)` (`in_review -> active`; buat `public_id` unik 12 karakter, set `activatedAt` & `expiresAt = + active_days` dari `Settings`, isi `adminPreviewLink` bila belum ada, tulis `Audit`)
  - `rejectOrder(orderCode: string, reason: string, deps: AdminActionDeps)` (`in_review -> rejected`; alasan wajib 1..300 char, tolak formula trigger prefix, tulis `Audit`)
  - `extendOrder(orderCode: string, extraDays: number, deps: AdminActionDeps)` (`active -> active` atau `expired -> active` selama masih dalam `grace_days`; validasi `extraDays` integer 1..3650; tulis `Audit`)
  - `toggleSuspendOrder(orderCode: string, deps: AdminActionDeps, opts?: { forceSuspend?: boolean; reportId?: string })` (ubah `is_suspended` di `Gifts`; jika dari `Reports` tandai report `resolved`; tolak jika `deleted`; tulis `Audit`)
  - `permanentlyDeleteOrder(orderCode: string, deps: AdminActionDeps, opts?: { reason?: string; actorLabel?: string; skipAudit?: boolean })` (cek `canTransition(status, "deleted")`; kumpulkan semua file foto + bukti bayar + `paymentProofFileId` + `driveFolderId`; hapus semua file dulu baru folder via `Drive.Files.remove`; jika Drive gagal non-404 batalkan sebelum ubah Sheet; hapus baris `Assets`; kosongkan PII & konten di `Orders`/`Gifts` sambil menyisakan baris minimal `order_code, template_id, status="deleted", tanggal`; tulis `Audit`)
  - `createTestOrder(deps: AdminActionDeps, opts?: { templateId?: string })` (buat order uji internal `draft` dengan `priceIdr: 0`, `buyerName: "Uji Internal Admin"`, `manageToken` + `manageTokenHash`, `adminPreviewLink`, tulis `Audit`, kembalikan `{ orderCode, manageToken, manageLink, adminPreviewLink, adminManageLink }`)

- [ ] **Step 1: Tulis tes merah komprehensif di `apps-script/tests/admin-actions.test.ts`**
  - `normalizeAdminEmail`: string email valid di-trim; kosong/spasi -> `"admin-unknown"`.
  - `resolveOrderCodeFromSheetSelection`: menolak baris header (baris 1), menolak tab tidak didukung (`Settings`), membaca dari tab `Orders` (col 0), tab `Gifts` (col 1), dan tab `Reports` (col 0 = `report_id`, col 1 = `public_id` -> lookup `orderCode`).
  - `approveOrder`:
    - Sukses `in_review -> active`: menghasilkan `publicId` 12 char unik (uji retry saat kolisi), set `activatedAt`, `expiresAt = now + active_days`, `reviewedAt`, bersihkan `rejectReason`, tulis `Audit` (`APPROVE_ORDER`).
    - Menolak status selain `in_review` (`draft`, `awaiting_payment`, `active`, `expired`, `rejected`, `deleted`) via `canTransition` + guard status.
  - `rejectOrder`:
    - Sukses `in_review -> rejected`, simpan `rejectReason` & `reviewedAt`, tulis `Audit` (`REJECT_ORDER`).
    - Menolak alasan kosong, `> 300` char, atau berawalan `=SUM(...)`, serta menolak status bukan `in_review`.
  - `extendOrder`:
    - Sukses `active` (+30 hari dari `expiresAt` yang masih di masa depan).
    - Sukses `expired -> active` selama `nowMs <= expiresAt + grace_days` (+90 hari dari `nowMs`, melewati `canTransition("expired", "active")`).
    - Menolak `expired` yang sudah melewati `grace_days`, menolak `draft`/`in_review`/`deleted`, menolak `extraDays <= 0` atau bukan integer atau `> 3650`.
  - `toggleSuspendOrder`:
    - Toggle `false -> true` (`SUSPEND_GIFT`) dan `true -> false` (`UNSUSPEND_GIFT`).
    - Bila diberi `reportId` (dari tab `Reports`), menandai laporan sebagai `resolved` dan mencatat `reportId` di `Audit`.
    - Menolak order berstatus `deleted`.
  - `permanentlyDeleteOrder`:
    - Menghapus semua file `photo` & `payment_proof` (termasuk `order.paymentProofFileId`) **sebelum** menghapus `driveFolderId`, menghapus baris `Assets`, mengosongkan `manageTokenHash`, `buyerName`, `buyerWhatsapp`, `paymentProofFileId`, `rejectReason`, `publicId`, `driveFolderId`, `adminPreviewLink`, `contentJson`, `themeJson`, `passwordHash`, `passwordSalt`, `passwordHint`, mempertahankan `orderCode`, `templateId`, `createdAt`, `updatedAt`, dan menuliskan `Audit`.
    - Bila `removeFilePermanently` gagal (error non-404), TIDAK mengubah status di Sheet dan TIDAK menghapus baris `Assets`.
    - Menolak `deleted` (tidak bisa transisi `deleted -> deleted`) dan menolak kode demo `TW-DEMO0001`/`TW-DEMO0002`.
  - `createTestOrder`:
    - Membuat order `draft` baru dengan `priceIdr: 0`, `manageTokenHash` valid untuk `manageToken` yang dikembalikan, `adminPreviewLink` terisi bila `ADMIN_SECRET` tersedia, menulis `Audit` (`CREATE_TEST_ORDER`).

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/admin-actions.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan `apps-script/src/core/admin-actions.ts`**

- [ ] **Step 4: Jalankan tes dan verifikasi HIJAU**
  - Run: `npx vitest run tests/admin-actions.test.ts && npm run typecheck` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/admin-actions.ts apps-script/tests/admin-actions.test.ts`
  - `git commit -m "feat(apps-script): implement pure admin actions with canTransition and audit trail"`

---

### Task 4: Ekstensi `sheets.ts` & Menu Google Sheet `apps-script/src/admin.ts` (TDD / Integrasi)

**Files:**
- Modify: `apps-script/src/sheets.ts`
- Create: `apps-script/src/admin.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/build.mjs`
- Test: `apps-script/tests/services.test.ts`

**Interfaces:**
- Produces in `apps-script/src/sheets.ts`:
  - `createSheetsRepository()` memenuhi `AdminRepository` (plus `CronRepository` & `ReportRepository`):
    - `findAllAssetsByOrderCode(orderCode: string): AssetFullRecord[]`
    - `deleteAssetsByOrderCode(orderCode: string): number` (dalam `withScriptLock`)
    - `appendAuditEntry(entry: AuditEntry): void` (dalam `withScriptLock`, sanitasi sel via `sanitizeCellForSheet`)
    - `listAllOrders(): OrderFullRecord[]` (1 batch `getValues`)
    - `listAllGifts(): GiftRecord[]` (1 batch `getValues`)
    - `listAllAssets(): AssetFullRecord[]` (1 batch `getValues`)
    - `addReportRecord(report: ReportRecord): void` (dalam `withScriptLock`, sanitasi sel via `sanitizeCellForSheet`)
    - `findReportById(reportId: string): ReportRecord | null`
    - `updateReportStatus(reportId: string, status: string): boolean` (dalam `withScriptLock`)
- Produces in `apps-script/src/admin.ts`:
  - `onOpen(): void` — membuat menu **"Temu Waktu"** dengan semua aksi PRD FR-D3 + trigger cron + rekonsiliasi Drive.
  - `adminApproveSelectedOrder(): void`
  - `adminRejectSelectedOrder(): void` (prompt alasan wajib)
  - `adminExtendSelectedOrder(): void` (prompt jumlah hari)
  - `adminToggleSuspendSelectedOrder(): void` (bekerja pada baris terpilih di `Orders`, `Gifts`, maupun `Reports`)
  - `adminPermanentlyDeleteSelectedOrder(): void` (konfirmasi ganda: `YES_NO` + prompt ketik ulang `orderCode` persis)
  - `adminCreateTestOrder(): void` (menampilkan Kode Order + Tautan Kelola + Tautan Preview Admin + Tautan Edit Admin)

- [ ] **Step 1: Tulis tes merah integrasi di `apps-script/tests/services.test.ts`**
  - Uji seluruh metode baru `createSheetsRepository()` (`appendAuditEntry` ber-`LockService` + sanitasi formula, `findAllAssetsByOrderCode`, `deleteAssetsByOrderCode`, `listAllOrders`/`listAllGifts`/`listAllAssets`, `addReportRecord`/`findReportById`/`updateReportStatus`).
  - Mock `SpreadsheetApp.getUi()` (`createMenu`, `alert`, `prompt`, `Button`, `ButtonSet`), `Session.getActiveUser()`, dan `getActiveSheet()` / `getActiveRange()`:
    - Uji `onOpen()` mendaftarkan menu `"Temu Waktu"` dengan seluruh item yang diharapkan.
    - Uji `adminApproveSelectedOrder()` menyetujui baris `in_review` terpilih, mengisi `public_id`, `expires_at`, menulis `Audit` dengan email admin (dan fallback `"admin-unknown"` saat `getEmail()` kosong).
    - Uji `adminRejectSelectedOrder()` membatalkan jika prompt CANCEL/kosong, dan menolak + menulis `Audit` jika alasan diisi.
    - Uji `adminExtendSelectedOrder()` memperpanjang `active` dan `expired` (dalam masa tenggang) lewat prompt hari.
    - Uji `adminToggleSuspendSelectedOrder()` dari tab `Reports` menangguhkan gift terkait dan mengubah status report menjadi `resolved`.
    - Uji `adminPermanentlyDeleteSelectedOrder()` membatalkan bila konfirmasi #1 NO atau ketikan konfirmasi #2 tidak cocok dengan `orderCode`, dan menghapus permanen file Drive + mengosongkan PII bila kedua konfirmasi lolos.
    - Uji `adminCreateTestOrder()` menambahkan order uji ke `Orders`/`Gifts` + menulis `Audit`.

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan ekstensi `sheets.ts`, buat `admin.ts`, ekspor di `Code.ts`, dan perbarui footer `build.mjs`**
  - Pastikan semua penulisan Sheets terbungkus `withScriptLock(10_000)` dan dalam batch.

- [ ] **Step 4: Jalankan tes + build esbuild dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/sheets.ts apps-script/src/admin.ts apps-script/src/Code.ts apps-script/build.mjs apps-script/tests/services.test.ts`
  - `git commit -m "feat(apps-script): add Google Sheet Temu Waktu admin menu and repository extensions"`

---

### Task 5: Cron Harian Idempoten & Batch (`cron-logic.ts` + `cron.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/cron-logic.ts`
- Create: `apps-script/src/cron.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/build.mjs`
- Test: `apps-script/tests/cron-logic.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Consumes: `permanentlyDeleteOrder`, `AdminRepository` (`core/admin-actions.ts`), `canTransition`, `isDraftExpired` (`core/status.ts`), `parsePositiveIntSetting` (`core/handlers.ts`).
- Produces in `apps-script/src/core/cron-logic.ts`:
  - `DEFAULT_CRON_MAX_DURATION_MS = 270_000` (4,5 menit — di bawah batas 6 menit GAS)
  - `DEFAULT_CRON_BATCH_LIMIT = 50`
  - `CronMaintenanceReport`: `{ ok: boolean; draftsDeleted: number; giftsExpired: number; expiredDeleted: number; skippedDemo: number; processedTotal: number; stoppedEarly: boolean; errors: Array<{ orderCode: string; step: "draft_cleanup" | "expire_active" | "grace_cleanup"; message: string }>; durationMs: number; timestamp: string }`
  - `runDailyMaintenanceCore(deps: CronMaintenanceDeps): CronMaintenanceReport`
- Produces in `apps-script/src/cron.ts`:
  - `runDailyMaintenance(): CronMaintenanceReport` (fungsi trigger harian tunggal)
  - `installOrCheckDailyCronTrigger(): { status: "created" | "already_installed" | "deduplicated"; triggerCount: number; handler: "runDailyMaintenance"; hour: number }` (idempoten, aman dipanggil berulang kali dari menu Sheet maupun editor)

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/cron-logic.test.ts` & `apps-script/tests/services.test.ts`**
  - Uji 3 langkah FR-F1 dalam satu eksekusi:
    - (a) `draft` & `awaiting_payment` yang melewati `draft_expires_at` dihapus permanen (file Drive + folder + `Assets` + kosongkan PII + `status = "deleted"`), sedangkan draf belum kedaluwarsa tidak disentuh.
    - (b) `active` dengan `expires_at <= now` ditandai `expired` via `canTransition("active", "expired")`; `active` belum lewat tidak disentuh; demo order (`TW-DEMO0001`, `TW-DEMO0002`) tidak pernah dihapus.
    - (c) `expired` dengan `now >= expires_at + grace_days` (default 30 hari dari `Settings`) dihapus permanen + kosongkan PII; `expired` masih dalam masa tenggang (`< grace_days`) TIDAK dihapus.
  - **Uji idempoten (jalankan 2× berturut-turut):** panggilan ke-2 langsung sesudah panggilan ke-1 menghasilkan `draftsDeleted: 0, giftsExpired: 0, expiredDeleted: 0, errors: []`, tanpa panggilan Drive/write berulang pada order yang sudah diproses.
  - **Uji batch besar & batas waktu `< 5 menit`:**
    - Dengan 120 order kedaluwarsa dan `batchLimit: 50`, run #1 memproses tepat 50 (`stoppedEarly: true`), run #2 memproses 50 (`stoppedEarly: true`), run #3 memproses 20 (`stoppedEarly: false`), total 120 bersih tanpa duplikasi.
    - Dengan jam mock yang melompat melewati `maxDurationMs` setelah 3 item, loop berhenti aman (`stoppedEarly: true`) dan tetap menulis ringkasan ke `Audit`.
  - **Uji isolasi error:** 1 order gagal `removeFilePermanently` dicatat di `errors[]`, tidak menandai order itu `deleted`, dan tetap menyelesaikan order lain dalam batch.
  - Uji `Audit`: setiap eksekusi menulis 1 baris ringkasan `CRON_DAILY_MAINTENANCE` ke tab `Audit`.
  - Di `services.test.ts`: uji `installOrCheckDailyCronTrigger()` membuat tepat 1 trigger harian (`everyDays(1).atHour(3)`), pemanggilan ke-2 tidak menambah duplikat (`already_installed`), dan bila ada 2 trigger duplikat akan membersihkan menjadi 1 (`deduplicated`).

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/cron-logic.test.ts tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan `apps-script/src/core/cron-logic.ts` dan `apps-script/src/cron.ts`, ekspor di `Code.ts` & `build.mjs`**

- [ ] **Step 4: Jalankan tes + build esbuild dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/cron-logic.ts apps-script/src/cron.ts apps-script/src/Code.ts apps-script/build.mjs apps-script/tests/cron-logic.test.ts apps-script/tests/services.test.ts`
  - `git commit -m "feat(apps-script): add idempotent batched daily cron and trigger installer"`

---

### Task 6: Rekonsiliasi File Drive Yatim (`reconcile.ts` + `drive.ts` + `cron.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/reconcile.ts`
- Modify: `apps-script/src/drive.ts`
- Modify: `apps-script/src/cron.ts`
- Modify: `apps-script/src/admin.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/build.mjs`
- Test: `apps-script/tests/reconcile.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Produces in `apps-script/src/core/reconcile.ts`:
  - `DriveInventoryEntry`: `{ driveFileId: string; name: string; area: "order_photo" | "order_folder" | "payment_proof"; orderCodeHint?: string }`
  - `ReconciliationDiff`: `{ totalScanned: number; referencedCount: number; orphanFiles: DriveInventoryEntry[]; orphanFolders: DriveInventoryEntry[] }`
  - `findOrphanDriveEntries(input: { driveEntries: readonly DriveInventoryEntry[]; orders: readonly OrderFullRecord[]; assets: readonly AssetFullRecord[] }): ReconciliationDiff`
  - `reconcileOrphanDriveFilesCore(deps, opts: { dryRun: boolean; maxDurationMs?: number; batchLimit?: number })`
- Produces in `apps-script/src/drive.ts`:
  - `listDriveInventoryForReconciliation(): DriveInventoryEntry[]` (read-only: memindai `orders/<orderCode>/*` dan `payment-proofs/*` tanpa membuat folder baru, melewati item `isTrashed()`)
- Produces in `apps-script/src/cron.ts`:
  - `runDriveReconciliationCheck()` (dry-run aman, dipanggil dari menu Sheet atau editor, tulis ringkasan `RECONCILE_DRIVE_DRY_RUN` ke `Audit`)
  - `cleanupOrphanDriveFiles()` (editor-only, menghapus file yatim lalu folder yatim via `Drive.Files.remove` dengan batas batch/waktu, tulis `RECONCILE_DRIVE_CLEANUP` ke `Audit`)

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/reconcile.test.ts` & `apps-script/tests/services.test.ts`**
  - Uji `findOrphanDriveEntries`:
    - File foto & folder milik order aktif/draft/in_review/expired TIDAK dianggap yatim.
    - File bukti bayar yang direferensikan oleh `Orders.paymentProofFileId` ATAU `Assets` order non-`deleted` TIDAK dianggap yatim.
    - File/folder yang hanya dimiliki order `status === "deleted"` atau tidak ada di `Assets`/`Orders` terdeteksi sebagai `orphanFiles` / `orphanFolders`.
  - Uji `reconcileOrphanDriveFilesCore`:
    - Mode `dryRun: true` tidak pernah memanggil `removeFilePermanently`, melaporkan jumlah yatim, dan menulis `Audit` (`RECONCILE_DRIVE_DRY_RUN`).
    - Mode `dryRun: false` menghapus `orphanFiles` terlebih dulu sebelum `orphanFolders`, mematuhi `batchLimit` & `maxDurationMs`, dan menulis `Audit` (`RECONCILE_DRIVE_CLEANUP`).
    - Setelah `permanentlyDeleteOrder` + cron selesai, rekonsiliasi menghasilkan `orphanFiles: [], orphanFolders: []` (memenuhi AC FR-F1).
  - Di `services.test.ts`: uji `listDriveInventoryForReconciliation()` memindai `orders/` dan `payment-proofs/` secara read-only (tidak membuat folder bila belum ada) dan melewati folder/file `isTrashed()`.

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/reconcile.test.ts tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan `reconcile.ts`, perluas `drive.ts`, hubungkan ke `cron.ts`, `admin.ts`, `Code.ts`, dan `build.mjs`**

- [ ] **Step 4: Jalankan tes + build esbuild dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/reconcile.ts apps-script/src/drive.ts apps-script/src/cron.ts apps-script/src/admin.ts apps-script/src/Code.ts apps-script/build.mjs apps-script/tests/`
  - `git commit -m "feat(apps-script): add Drive orphan reconciliation logic and runner"`

---

### Task 7: Action `report` (Tab `Reports`), Verifikasi `getPublicConfig` (`Settings` + `Music`), & Penghitung Dibuka (TDD)

**Files:**
- Create: `apps-script/src/core/report-handler.ts`
- Modify: `apps-script/src/Code.ts` (`phase: 3`, routing `case "report":`)
- Test: `apps-script/tests/report-handler.test.ts`, `apps-script/tests/handlers.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Consumes: `REPORT_GLOBAL_RATE_LIMIT`, `REPORT_PER_GIFT_RATE_LIMIT`, `checkAndConsumeRateLimit` (`core/ratelimit.ts`), `generatePublicId` (`core/codes.ts`), `hasFormulaTriggerPrefix` (`core/order-validation.ts`), `TurnstileVerifier` (`core/order-handlers.ts`), `GiftRecord`, `OrderRecord`, `ReportRecord` (`core/handlers.ts`).
- Produces in `apps-script/src/core/report-handler.ts`:
  - `REPORT_REASONS = ["harassment", "unauthorized_photo", "inappropriate_content", "hate_speech", "spam_scam", "other"] as const`
  - `ReportReason = (typeof REPORT_REASONS)[number]`
  - `MAX_REPORT_NOTE_LENGTH = 500`
  - `ReportHandlerData`: `{ reportId: string; status: "open"; createdAt: string }`
  - `handleReport(body: Record<string, unknown>, deps: ReportHandlerDeps): ApiResponse<ReportHandlerData>`

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/report-handler.test.ts`, `apps-script/tests/handlers.test.ts`, & `apps-script/tests/services.test.ts`**
  - Di `report-handler.test.ts`:
    - Menolak honeypot (`honeypot` atau `website` terisi) -> `INVALID_INPUT`.
    - Memverifikasi Turnstile bila `deps.turnstile` disediakan (fail-closed -> `FORBIDDEN`).
    - Menerapkan rate limit global 20/jam (`atomic: true`, memanggil `withLock`) dan per-gift 5/jam (`report:${publicId}`) -> `RATE_LIMITED`.
    - Menolak `publicId` kosong/terlalu panjang, `reason` di luar `REPORT_REASONS`, `note > 500` karakter, dan `note` berawalan formula (`=`, `+`, `-`, `@`, `\t`).
    - Menolak `publicId` yang tidak ditemukan atau order berstatus `deleted` -> `NOT_FOUND`.
    - Sukses menyimpan baris ke `Reports` (`report_id: rpt_...`, `public_id`, `reason`, `note`, `status: "open"`, `created_at`) dan mengembalikan `{ reportId, status: "open", createdAt }`.
  - Di `handlers.test.ts` & `services.test.ts`:
    - Verifikasi lengkap `getPublicConfig` membaca seluruh `Settings` (`price_idr`, `admin_wa`, `qris_url`, `pay_instructions`, `terms_version`, `active_days`, `draft_days`, `grace_days`) dan memfilter tab `Music` hanya `is_active === true`.
    - Verifikasi `doPost` merutekan `action: "report"` dan `ping` mengembalikan `phase: 3`.
    - Verifikasi alur `view` mencatat `view_count`, `first_viewed_at`, `last_viewed_at` secara akurat di tab `Gifts` dan tetap mengabaikan gift `suspended`/`expired` serta dedupe 30 menit.

- [ ] **Step 2: Jalankan tes dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/report-handler.test.ts tests/handlers.test.ts tests/services.test.ts` di `apps-script`.

- [ ] **Step 3: Implementasikan `apps-script/src/core/report-handler.ts` dan daftarkan di `apps-script/src/Code.ts` (`phase: 3`)**

- [ ] **Step 4: Jalankan seluruh suite tes Apps Script + typecheck + build dan verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck && npm run build` di `apps-script`.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core/report-handler.ts apps-script/src/Code.ts apps-script/tests/`
  - `git commit -m "feat(apps-script): add report action, verify public config, and bump API phase to 3"`

---

### Task 8: Kontrak `GiftApi` & Mode Admin (`?a=`) di Frontend (`/preview`, `/kelola`, `DynamicForm`)

**Files:**
- Modify: `lib/api/types.ts`
- Modify: `lib/api/gas.ts`
- Modify: `components/gift/Watermark.tsx`
- Modify: `components/order/PhotoUploader.tsx`
- Modify: `components/order/CustomSlugField.tsx`
- Modify: `components/order/DynamicForm.tsx`
- Modify: `app/preview/page.tsx`
- Modify: `app/kelola/page.tsx`
- Create: `tests/gas-api.test.ts`

**Interfaces:**
- Produces in `lib/api/types.ts`:
  - `token?: string; adminSig?: string` pada `GetOrderInput`, `SaveOrderInput`, `UploadPhotoInput`, `DeletePhotoInput`, `GetPreviewInput`, `CheckSlugInput`.
  - `accessMode?: "buyer" | "admin"` pada `GetOrderResult` dan `GetPreviewResult`.
  - `ReportReason = "harassment" | "unauthorized_photo" | "inappropriate_content" | "hate_speech" | "spam_scam" | "other"`.
  - `ReportInput`: `{ publicId: string; reason: ReportReason; note?: string; turnstileToken?: string; honeypot?: string }`.
  - `ReportResult`: `{ reportId: string; status: "open"; createdAt: string }`.
  - `GiftApi.report(input: ReportInput): Promise<ApiResponse<ReportResult>>`.

- [ ] **Step 1: Tulis tes merah `tests/gas-api.test.ts` untuk `createGasApi`**
  - Uji `getPreview`, `getOrder`, `saveOrder`, `uploadPhoto`, `deletePhoto`, `checkSlugAvailability` meneruskan `adminSig` saat disediakan (dan tetap meneruskan `token` untuk mode pembeli tanpa mencampurnya).
  - Uji `report` mengirim `{ action: "report", publicId, reason, note, honeypot }` dengan `Content-Type: text/plain;charset=utf-8` dan memetakan amplop respons sukses/error (`RATE_LIMITED`, `INVALID_INPUT`, `NOT_FOUND`).

- [ ] **Step 2: Jalankan tes frontend dan verifikasi GAGAL (merah)**
  - Run: `npx vitest run tests/gas-api.test.ts` (via cache f2fs `$HOME/.cache/temu_gift-exec`).

- [ ] **Step 3: Perbarui `lib/api/types.ts` & `lib/api/gas.ts`**
  - Tambahkan dukungan `adminSig` opsional di semua metode relevan dan tambahkan metode `report`.

- [ ] **Step 4: Perbarui `Watermark.tsx`, `PhotoUploader.tsx`, `CustomSlugField.tsx`, `DynamicForm.tsx`, `app/preview/page.tsx`, dan `app/kelola/page.tsx`**
  - `Watermark.tsx`: tambah prop `mode?: "buyer" | "admin"` dan `status?: string`. Saat `mode === "admin"`, tampilkan penanda `"Preview Mode Admin"` dan tombol `"Edit Order (Mode Admin)"` menuju `/kelola/<orderCode>?a=<adminSig>` (memakai `<a href=...>`).
  - `app/preview/page.tsx`: baca `?t=` dan `?a=` dari `window.location.search`. Jika `?a=` ada, kirim `{ orderCode, adminSig }`, bangun `manageHref` dengan `?a=`, dan pasang `<Watermark mode="admin" ... />`. Pesan error `FORBIDDEN` membedakan antara token pembeli dan tanda tangan admin.
  - `PhotoUploader.tsx` & `CustomSlugField.tsx`: tambah prop `adminSig?: string` (dengan `manageToken?: string`); kirim `adminSig` bila tersedia ke `uploadPhoto`, `deletePhoto`, dan `checkSlugAvailability`.
  - `DynamicForm.tsx`:
    - Tambah prop `adminSig?: string` (`manageToken?: string`).
    - Gunakan `hasCredential = Boolean(manageToken?.trim() || adminSig?.trim())`.
    - Teruskan `adminSig` ke `giftApi.saveOrder`, `PhotoUploader`, `CustomSlugField`, dan `previewHref` (`/preview/<kode>?a=<adminSig>`).
    - Pada `mode === "admin"`: jangan mewajibkan `buyerName`/`buyerWhatsapp` saat menyimpan jika order tidak memilikinya (seperti order uji internal), namun tetap validasi penuh konten & tema saat status `awaiting_payment`/`in_review`/`active`/`expired`; lewati autosave cache `localStorage` (sudah ditangani `mode === "admin"`).
  - `app/kelola/page.tsx`:
    - Baca `?t=` dan `?a=` dari `window.location.search`. `isAdminMode = Boolean(adminSig)`.
    - Panggil `giftApi.getOrder({ orderCode, ...(adminSig ? { adminSig } : { token }) })`.
    - Pada Mode Admin:
      - Tampilkan banner jelas `"Mode Admin — Anda sedang mengelola order ini dengan tanda tangan admin"` di header.
      - Default tab ke `"edit"` bila `canEdit`.
      - Sembunyikan bagian unggah bukti bayar pembeli di tab Status/Ringkasan (ganti dengan ringkasan info pembeli, status bukti bayar, `publicId`, `customSlug`, dan tautan `/g/<slug>` jika sudah aktif).
      - `previewHref` memakai `?a=<adminSig>`.
      - Render `<DynamicForm mode={isAdminMode ? "admin" : "buyer"} manageToken={isAdminMode ? "" : token} adminSig={adminSig} ... />`.

- [ ] **Step 5: Jalankan tes frontend, lint, dan typecheck**
  - Run: `npm run test && npm run lint && npx tsc --noEmit`.
  - Expected: Seluruh tes PASS, 0 lint error, 0 TS error.

- [ ] **Step 6: Commit**
  - `git add lib/api/ components/gift/Watermark.tsx components/order/ app/preview/page.tsx app/kelola/page.tsx tests/gas-api.test.ts`
  - `git commit -m "feat(frontend): support admin signature (?a=) mode in preview, kelola, and DynamicForm"`

---

### Task 9: Tombol Kecil "Laporkan" di `/g` (`ReportDialog.tsx`), Filter Bot Aman, & `.env.example`

**Files:**
- Create: `components/gift/ReportDialog.tsx`
- Modify: `app/g/page.tsx`
- Modify: `.env.example`
- Create: `tests/report-reasons.test.ts`

**Interfaces:**
- Consumes: `giftApi.report`, `ReportReason` (`lib/api/types.ts`).
- Produces in `components/gift/ReportDialog.tsx`:
  - `REPORT_REASON_OPTIONS`: daftar 6 opsi berlabel Bahasa Indonesia yang konsisten 1:1 dengan `REPORT_REASONS` di `apps-script/src/core/report-handler.ts`.
  - `ReportDialog({ publicId }: { publicId: string })`:
    - Tombol pemicu kecil & tenang di pojok kiri bawah (`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30`, target sentuh `min-h-[44px]`, ikon `Flag` + teks `"Laporkan"` ber-`text-xs text-[var(--muted)]`), tidak bertabrakan dengan `MusicPlayer` di kanan bawah dan tidak pernah menutup konten karena `<main>` di `SceneRunner` punya `pb-28`.
    - Dialog modal aksesibel (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, tutup via tombol `×` / backdrop / tombol `Escape`), 6 pilihan alasan radio, textarea catatan opsional maks 500 karakter (`text-base` >= 16px di HP), field honeypot tersembunyi, status kirim/sukses/error/rate-limit yang jelas.
    - Tidak memakai `dangerouslySetInnerHTML`, tidak memakai CDN, mematuhi 5 preset tema `DESIGN.md` via CSS variables (`--surface`, `--bg`, `--text`, `--muted`, `--primary`, `--on-primary`, `--border`).

- [ ] **Step 1: Tulis tes merah `tests/report-reasons.test.ts`**
  - Verifikasi seluruh kode alasan pada `REPORT_REASON_OPTIONS` cocok 1:1 dengan daftar alasan backend (`harassment`, `unauthorized_photo`, `inappropriate_content`, `hate_speech`, `spam_scam`, `other`) dan memiliki label Bahasa Indonesia non-kosong.

- [ ] **Step 2: Buat `components/gift/ReportDialog.tsx` dan integrasikan ke `app/g/page.tsx`**
  - Di `app/g/page.tsx`:
    - Render `<ReportDialog publicId={gift.publicId} />` hanya ketika gift aktif & sudah terbuka (`!gift.locked`); JANGAN pasang di `/preview` atau `/demo/[templateId]`.
    - Tambahkan helper `isLikelyCrawlerUserAgent()` di `app/g/page.tsx` untuk melewatkan `giftApi.view` hanya pada crawler mesin pencari (`/(googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|crawler|spider)/i`) — **JANGAN** memblokir `WhatsApp` in-app browser.
  - Perbarui `.env.example` untuk mendokumentasikan Script Property opsional `SITE_URL` (agar `admin_preview_link` di Sheet menjadi URL lengkap yang bisa langsung diklik) serta menandai `ADMIN_SECRET` aktif pada Fase 3.

- [ ] **Step 3: Jalankan verifikasi frontend lengkap**
  - Run: `npm run test && npm run lint && npx tsc --noEmit && npm run build` (`next build --webpack` di cache f2fs Android).
  - Expected: Semua tes PASS, 0 lint/TS error, seluruh rute statis `out/` terbangun bersih, 0 `ADMIN_SECRET` di bundel `out/`, 0 Google Fonts CDN, 0 GSAP.

- [ ] **Step 4: Commit**
  - `git add components/gift/ReportDialog.tsx app/g/page.tsx .env.example tests/report-reasons.test.ts`
  - `git commit -m "feat(frontend): add subtle report dialog on /g and document SITE_URL property"`

---

### Task 10: Gerbang Verifikasi, Code Review, Checkpoint Akhir Fase 3, & Handoff

**Files:**
- Modify: `docs/DECISIONS.md`
- Create: `docs/handoff/fase-3.md`

- [ ] **Step 1: `verification-before-completion` — Jalankan semua gerbang verifikasi dan tampilkan keluaran nyata**
  - Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):
    - `npm run test` (Vitest seluruh file hijau)
    - `npm run typecheck` (0 error)
    - `npm run build` (`dist/Code.js` + `dist/appsscript.json` bersih; verifikasi seluruh global wrapper menu & cron ada di `dist/Code.js`)
  - Frontend (`$HOME/.cache/temu_gift-exec`):
    - `npm run lint` (0 error/warning)
    - `npx tsc --noEmit` (0 error)
    - `npm run test` (Vitest seluruh file hijau)
    - `next build --webpack` (`output: 'export'` bersih, cek grep `ADMIN_SECRET`, `HMAC_SECRET`, `dangerouslySetInnerHTML`, CDN Google Fonts, dan GSAP pada `out/` = 0)

- [ ] **Step 2: `requesting-code-review` & `receiving-code-review`**
  - Tinjau seluruh diff Fase 3 terhadap spesifikasi dan standar kualitas; verifikasi setiap temuan secara teknis dan perbaiki temuan valid lalu jalankan ulang gerbang verifikasi.

- [ ] **Step 3: Checkpoint Akhir #1 — Audit Keamanan Read-Only (`docs/ANTIGRAVITY_PROMPTS.md` §D)**
  - Jalankan audit read-only penuh atas seluruh action Apps Script, tanda tangan admin `?a=`, menu admin, cron, rekonsiliasi, action `report`, `LockService`, rate limit, dan bundel frontend.
  - Tangani seluruh temuan **Kritis/Tinggi** (dan Medium yang masuk akal untuk Fase 3) dengan TDD + jalankan ulang gerbang verifikasi.

- [ ] **Step 4: Checkpoint Akhir #2 — `improve-codebase-architecture`**
  - Baca dan jalankan `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/improve-codebase-architecture/SKILL.md` sebagai checkpoint arsitektur akhir Fase 3; catat peluang deepening/refactoring di `docs/DECISIONS.md` dan `docs/handoff/fase-3.md` (terapkan hanya bila aman & dalam batas lingkup, atau simpan rekomendasi terstruktur untuk Fase 4).

- [ ] **Step 5: Pembaruan `docs/DECISIONS.md`, Penutup `finishing-a-development-branch`, & `handoff`**
  - Catat keputusan teknis Fase 3 di `docs/DECISIONS.md` (termasuk status `[MED-2]` tetap untuk Fase 5, desain RichText hyperlink bukti bayar, desain batch `< 5 menit` cron, hasil audit keamanan §D, dan hasil `improve-codebase-architecture`).
  - Jalankan `finishing-a-development-branch` (**tampilkan opsi saja — JANGAN merge atau push sendiri**).
  - Baca dan jalankan `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md` → tulis `docs/handoff/fase-3.md` (status, artefak, hal yang diuji vs belum bisa diuji manual di Google Sheet/Drive/HP, langkah berikut Fase 4).

---

## Re-plan If:
- Skema tab `Orders`/`Gifts`/`Reports`/`Audit` di Sheet nyata berbeda dari `SHEET_SCHEMAS` (18/14/6/5 kolom).
- `build.mjs` gagal mengekspor fungsi global GAS atau `clasp push` / pengujian di Sheet nyata menemukan batasan izin `Session.getActiveUser()` atau `Drive.Files.remove` yang memerlukan perubahan desain.
- Audit Keamanan §D menemukan celah arsitektural yang memerlukan perubahan kontrak API `GiftApi` secara breaking.
