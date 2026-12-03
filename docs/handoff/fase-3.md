# Handoff Fase 3 — Admin Sheet Menu, Tanda Tangan `?a=`, Cron Harian, Rekonsiliasi Drive & `report`

**Tanggal:** 2–3 Desember 2026
**Branch:** `fase-3` -> digabung lokal ke `master` tanpa push ke remote (basis awal `master` @ `c0bc147`)
**Commit implementasi terakhir sebelum penutupan:** `06bb6db` (`fix(security,ui): harden order auth failure throttle, atomic report per-gift limit, and admin strict save`)

---

## 1. Status Akhir & Ringkasan Pencapaian

Seluruh cakupan Fase 3 (`Task 0` s.d. `Task 9`), tindak lanjut Audit Keamanan §D, deploy live (`@10` + Cloudflare Pages `fase-3`), dan uji manual live di Google Sheet, Google Drive, serta browser telah selesai dan **LULUS**:

1. **Tindak Lanjut Fase 2 (`[MED-1]` & `drive.ts`):**
   - `CacheStore.withLock` berbasis `LockService.getScriptLock()` (3 detik) dipakai secara berurutan di luar `sheets.ts` `withScriptLock` (tanpa lock bersarang) di `apps-script/src/Code.ts`.
   - Rate limit gagal otorisasi (`ORDER_AUTH_FAIL_RATE_LIMIT` / `ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT` dengan `atomic: true`, termasuk probing `orderCode` yang tidak ditemukan pada jalur pembeli), rate limit `saveOrder` (`SAVE_ORDER_RATE_LIMIT`), dan `view` (`VIEW_*_RATE_LIMIT`) terpasang di `apps-script/src/core/`.
   - `apps-script/src/drive.ts` menjaga `typeof Drive === "undefined"` pada `removeFilePermanently` dan menapis `!candidate.isTrashed()` di pencarian folder & inventaris Drive.
2. **Menu Admin Google Sheet (`apps-script/src/admin.ts` & `core/admin-actions.ts`):**
   - `onOpen()` murni membangun UI menu **"Temu Waktu"** (`SpreadsheetApp.getUi()` saja; tanpa `PropertiesService`, `DriveApp`, `Session`, atau `LockService`).
   - Tersedia 8 aksi menu: Setujui order (`in_review -> active` + `public_id` + `expires_at`), Tolak order (alasan wajib, `-> rejected`), Perpanjang order (`active`/`expired` dalam masa tenggang `-> active`), Tangguhkan / Aktifkan kembali (`is_suspended` pada `Gifts`, termasuk dari tab `Reports`), Hapus permanen (konfirmasi ganda, hapus file Drive + kosongkan PII `-> deleted`), Buat kode pengujian internal, Pasang/Periksa Trigger Cron Harian, serta Jalankan Cek Rekonsiliasi File Drive Yatim.
   - Seluruh transisi melewati `canTransition` dan tercatat ke tab `Audit`.
3. **Tanda Tangan Admin (`?a=`) & Mode Admin Frontend:**
   - `ADMIN_SECRET` (minimal 16 karakter, tanpa fallback hardcoded) dengan verifikasi `timingSafeEqual` untuk `HMAC-SHA256(ADMIN_SECRET, orderCode)` di `apps-script/src/core/tokens.ts` dan `apps-script/src/auth.ts`.
   - `normalizeSiteBaseUrl` hanya menerima skema `https://` / `http://`; kolom `admin_preview_link` (`/preview/<kode>?a=<sig>`) dan tautan bukti bayar (`RichTextValue` file Drive privat pada kolom `payment_proof_file_id` di dalam `withScriptLock` tepat setelah `setValues`) diisi otomatis.
   - `getPreview`, `getOrder`, `saveOrder`, `uploadPhoto`, `deletePhoto`, dan `checkSlugAvailability` mendukung otorisasi `?a=` (audit `ADMIN_EDIT_ORDER`), sementara `submitOrder` dan `uploadPaymentProof` menolak `?a=` dengan `FORBIDDEN`.
   - Frontend `/kelola`, `/preview`, `DynamicForm` (`mode="admin"`), `PhotoUploader`, `CustomSlugField`, dan `Watermark` mendukung `?a=` tanpa membocorkan `ADMIN_SECRET` dan melewati validasi bidang `privasi-kirim` yang disembunyikan pada mode admin.
4. **Cron Harian Idempoten & Rekonsiliasi Drive (`apps-script/src/cron.ts`, `core/cron-logic.ts`, `core/reconcile.ts`):**
   - `runDailyMaintenance` bersifat idempoten terhadap 3 langkah FR-F1 (hapus `draft`/`awaiting_payment` lewat `draft_expires_at`, tandai `active -> expired` lewat `expires_at`, hapus permanen `expired` lewat `grace_days` default 30 hari + kosongkan PII) dengan batch `batchLimit = 50`, batas waktu aman `< 5 menit` (`270_000 ms`), dan ringkasan log ke tab `Audit`.
   - `installOrCheckDailyCronTrigger`, `runDriveReconciliationCheck`, dan `cleanupOrphanDriveFiles(opts)` terpasang dan terekspor ke global Apps Script (`18` fungsi global di `dist/Code.js`); folder root `Temu Waktu Gift`, `DRIVE_ROOT_FOLDER_ID`, `orders`, dan `payment-proofs` tidak pernah ditargetkan untuk dihapus.
5. **`Settings`, `Music`, `Reports`, & Penghitung Dibuka:**
   - `getPublicConfig` mengembalikan seluruh konfigurasi `Settings` (`priceIdr`, `adminWa`, `qrisUrl`, `payInstructions`, `termsVersion`, dll.) serta daftar `Music` aktif yang dibaca form order.
   - `action: "report"` (`apps-script/src/core/report-handler.ts`) menulis tab `Reports` dengan validasi enum 6 alasan, pengecekan awalan formula, honeypot, Turnstile opsional, dan rate limit atomik (`per-gift` + `global`) dengan `sanitizeCacheSegment`.
   - Frontend `components/gift/ReportDialog.tsx` dan `app/g/page.tsx` menyediakan tombol kecil `"Laporkan"` hanya setelah gift terbuka dan tetap mengizinkan preview WhatsApp (`isLikelyCrawlerUserAgent` hanya menyaring crawler mesin pencari).

---

## 2. Daftar Commit & File Utama

- `11fe94a` — `docs/plans/fase-3.md`
- `6fcf7f0` — Task 0: `[MED-1]` atomic rate limits & `drive.ts` guards
- `50cd0c5` — Task 1: `ADMIN_SECRET`, `?a=` signature, `SITE_URL` (`http`/`https`)
- `719d462` — Task 2: `?a=` backend auth, `admin_preview_link`, `RichTextValue` proof link
- `bcb364f` — Task 3: `apps-script/src/core/admin-actions.ts` + tests
- `b57b4b7` — Task 4: `apps-script/src/admin.ts`, `sheets.ts` `AdminRepository`, `Code.ts`, `build.mjs`
- `8aee990` — Task 5: `apps-script/src/cron.ts` & `core/cron-logic.ts`
- `f34e14a` + `9e95c8b` — Task 6: `apps-script/src/core/reconcile.ts`, `drive.ts` scanner, cron cleanup
- `c764e8b` — Task 7: `core/report-handler.ts`, `phase: 3`, `getPublicConfig`, `view`
- `f597848` — Task 8: Frontend `?a=` admin mode (`/kelola`, `/preview`, `DynamicForm`, `gas.ts`, `tests/gas-api.test.ts`)
- `cd49817` — Task 9: `ReportDialog.tsx`, `/g` integration, `.env.example`, `tests/report-reasons.test.ts`
- `06bb6db` — Final Fix Wave: `[MED-1]` unknown `orderCode` probe throttle + `atomic: true`, sanitized atomic `report:${cleanPid}`, `validateFullStrict` skip `privasi-kirim` in admin mode

---

## 3. Verifikasi Lokal, Review, Audit, Arsitektur & Uji Live

| Pemeriksaan | Ruang Lingkup | Hasil |
|---|---|---|
| Apps Script Vitest | `npm run test` (`$HOME/.cache/temu_gift-exec/apps-script`) | **19 file / 325 tes LULUS** |
| Apps Script Typecheck & Bundle | `npm run typecheck && npm run build` | **0 error**, `dist/Code.js` (18 fungsi global) |
| Frontend Lint & Typecheck | `npm run lint && npx tsc --noEmit` (`$HOME/.cache/temu_gift-exec`) | **0 error / 0 warning** |
| Frontend Vitest | `npm run test` (`$HOME/.cache/temu_gift-exec`) | **8 file / 78 tes LULUS** |
| Next.js Static Export | `NEXT_TEST_WASM_DIR=... npx next build --webpack` | **10/10 rute statis LULUS**; `0` rahasia/CDN/GSAP/`dangerouslySetInnerHTML` |
| Code Review (`master..06bb6db`) | Whole-branch review + scoped re-review `06bb6db` | **Approved / Ready to merge: Yes** (0 Critical, 0 Important) |
| Security Audit (§D) | Read-only audit Fase 1–3 | **0 Critical, 0 High**, `[MED-1]` ditutup `06bb6db`, `[MED-2]` ditunda ke Fase 5, **4 Low** |
| Architecture Checkpoint | `improve-codebase-architecture` | 4 kandidat pendalaman diidentifikasi (referensi saja); laporan HTML di `/data/user/0/com.agy/files/usr/tmp/architecture-review-fase3.html` |
| Deploy Apps Script `@10` & Smoke Test | `clasp push --force` + `clasp deploy` + `curl` (`GET/POST ping`, `getPublicConfig`, `track TW-U8DX3NE4`) | **LULUS** (`phase: 3`, `TW-U8DX3NE4` `in_review` sebelum disetujui) |
| Cloudflare Pages Preview (`fase-3`) | `wrangler pages deploy out --branch fase-3` (`NEXT_PUBLIC_API_URL` -> `@10`) + `HEAD` rute utama & privat | **LULUS (`HTTP/2 200`)** (`https://fase-3.temu-waktu-gift-spike.pages.dev`, `DENY`, CSP, `noindex, nofollow`) |
| Uji Manual Live Pemilik | Sheet + Drive + Browser: Create Test Order, Approve `TW-U8DX3NE4`, `?a=` Preview & Edit Admin, `Report` -> Suspend dari `Reports` -> Unsuspend, Extend +30 hari, Reject & Permanent Delete `TW-EX88RM6K` (+ file bukti bayar Drive), Trigger Cron Harian idempoten, Rekonsiliasi Drive (`0` yatim), & `Audit` | **LULUS (Semua Skenario)** |

---

## 4. Belum Teruji / Ditunda / Backlog Minor

- **Belum teruji otomatis / runtime terpisah:**
  - Eksekusi terjadwal otomatis `runDailyMaintenance` oleh pemicu harian jam `02:00` di produksi seiring waktu (trigger sudah terpasang idempoten; logika batch/idempoten sudah diuji penuh di Vitest).
  - Pengujian otomatis komponen React/DOM (seperti perilaku runtime `DynamicForm` mode admin); repo belum memakai harness test DOM, sedangkan static check + uji manual browser sudah lulus.
- **Item keamanan & arsitektur terbuka:**
  - `[MED-2]` (dari Fase 2): Widget Turnstile frontend + izin CSP `https://challenges.cloudflare.com` + menunda `createOrder` hingga interaksi pengguna pertama — dijadwalkan untuk **Fase 5**.
  - `LOW-1`: Sebagian penghitung rate limit selain `order_auth_fail` dan `report` (`CREATE_ORDER`, `UNLOCK`, `CHECK_SLUG`, `TRACK`, `VIEW`, `SAVE_ORDER`, `MEDIA_UPLOAD`) masih memakai pola non-atomik, dan `CacheService` tetap fail-open bila `CacheStore` melempar error.
  - `LOW-2`: Permintaan `report` atau `view` berulang dengan `publicId` palsu tetap menghabiskan kuota global sebelum cek Sheets (`findGiftByPublicId`).
  - `LOW-3`: Celah TOCTOU kecil saat penghapusan foto (`handleDeletePhoto`) atau hapus permanen (`permanentlyDeleteOrder`) dengan edit konkuren tepat di antara bacaan dan lock.
  - `LOW-4`: `readTabDataRows` mengembalikan `[]` jika tab `Orders` tidak ditemukan; hindari menjalankan `cleanupOrphanDriveFiles()` tanpa `Orders` sheet yang sehat (pengaman folder root tetap aktif dan cek menu memakai `dryRun: true`).
- **Kandidat arsitektur (`improve-codebase-architecture`) — dicatat sebagai referensi:**
  1. *(Rekomendasi utama — Strong)* Perdalam seam persistensi transaksi di `apps-script/src/sheets.ts` (`OrderRepository` / `AdminRepository` -> operasi atomik per transaksi domain & batch cron).
  2. *(Strong)* Konsolidasikan manajemen sesi, kredensial (`?t=`/`?a=`), hidrasi data, dan cache `localStorage` dari `kelola`, `preview`, `OrderWizardClient`, dan `DynamicForm` ke satu modul sesi di `lib/`.
  3. *(Worth exploring)* Satukan guard permintaan & otorisasi (`honeypot`, Turnstile, dual rate limit, verifikasi `?t=`/`?a=`) serta tabel dispatch `Code.ts`.
  4. *(Speculative)* Satukan aturan validasi domain murni (`slug.ts`, `embed.ts`, aturan batas konten) agar tidak terduplikasi antara `lib/` dan `apps-script/src/core/`.

---

## 5. Langkah Lanjutan untuk Sesi Berikutnya (Fase 4 — Polish UI, Optimasi Mobile & Copy Bahasa Indonesia)

1. **Status Branch Saat Penutupan:**
   - Branch `fase-3` telah **di-merge secara lokal ke `master`** (tanpa `git push` ke remote) dan branch `fase-3` lokal sudah dibersihkan.
   - Mulai Fase 4 dari `master` terbaru (atau buat branch baru `fase-4` dari `master`).
2. **Skill workflow Fase 4 (`docs/SKILLS_WORKFLOW.md` §3):**
   - Baca terlebih dahulu `AGENTS.md`, `CONTEXT.md`, `DESIGN.md`, `docs/PRD.md`, `docs/DECISIONS.md`, dan `docs/handoff/fase-3.md`.
   - Rencana: `writing-plans` -> `docs/plans/fase-4.md` -> tunggu persetujuan `"lanjut"`.
   - Eksekusi: `subagent-driven-development` / `executing-plans`, tanpa mengubah kontrak API/logika backend secara tidak perlu.
   - Audit & poles UI: jalankan `impeccable critique`, `impeccable polish`, `impeccable audit`, dan `impeccable harden` (pakai preset di `docs/TEMPLATES.md §4` & `DESIGN.md`), plus verifikasi `prefers-reduced-motion`, fokus keyboard, dan mobile WebView.
   - Verifikasi & Penutup: `verification-before-completion`, `requesting-code-review`, `finishing-a-development-branch`, dan `handoff` -> `docs/handoff/fase-4.md`.
