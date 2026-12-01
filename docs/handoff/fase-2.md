# Handoff Fase 2 — Alur Order

**Tanggal:** 1 Desember 2026
**Status:** Fase 2 selesai pada branch `fase-2` (bercabang dari `master` di `5b0cc12`, tetap di `fase-2` sesuai pilihan Opsi 1 pemilik). Seluruh gerbang verifikasi lokal (`apps-script` Vitest 233/233 + `tsc` + `esbuild`; frontend `eslint` + `tsc` + Vitest 68/68 + `next build --webpack` 10/10 rute), `impeccable onboard` & `audit`, Final Whole-Branch Code Review (`Approved`), Audit Keamanan read-only (§D) + perbaikan temuan Critical/High/Medium#3/Low, deploy live Apps Script **`@9`**, uji live E2E 28 langkah pada Sheet uji, dan deploy preview Cloudflare Pages **`fase-2`** **LULUS**.

---

## Ringkasan Pencapaian & Referensi Artefak

- **Deployment Live & Preview:**
  - Apps Script Web App aktif: **`@9`** (`AKfycbyuFIYLDCR79NXDebQ8ghODXKYHnKh0G7QEs7tkPDgEZXJGNEcR5F36AKY4sL46MTKIhg`)
  - Preview Cloudflare Pages (`fase-2`): `https://fase-2.temu-waktu-gift-spike.pages.dev` (mengarah ke `@9`)
- **Rencana & Keputusan:** [docs/plans/fase-2.md](file:///sdcard/temu_gift/docs/plans/fase-2.md), [docs/DECISIONS.md](file:///sdcard/temu_gift/docs/DECISIONS.md) (termasuk penutupan #3 konflik `/pesan/sukses` vs `/pesan/[templateId]`, keputusan keamanan Fase 2, dan tabel hasil uji live `@9`).
- **Hardening Minor Fase 1 (Task 0):** [apps-script/src/Code.ts](file:///sdcard/temu_gift/apps-script/src/Code.ts), [apps-script/src/core/handlers.ts](file:///sdcard/temu_gift/apps-script/src/core/handlers.ts), [apps-script/src/core/status.ts](file:///sdcard/temu_gift/apps-script/src/core/status.ts), [apps-script/src/core/tokens.ts](file:///sdcard/temu_gift/apps-script/src/core/tokens.ts).
- **Backend Apps Script Fase 2 (`apps-script/`, 15 file / 230 tes Vitest lulus):**
  - Modul murni `core/`: [slug.ts](file:///sdcard/temu_gift/apps-script/src/core/slug.ts), [media.ts](file:///sdcard/temu_gift/apps-script/src/core/media.ts) (dekoder base64 murni + validasi magic bytes JPEG/PNG/WebP + kuota per template), [order-validation.ts](file:///sdcard/temu_gift/apps-script/src/core/order-validation.ts) (termasuk proteksi formula injection), [order-handlers.ts](file:///sdcard/temu_gift/apps-script/src/core/order-handlers.ts) (10 action Fase 2 dengan DI, validasi ketat `awaiting_payment` & `uploadPaymentProof`, pengosongan `customSlug: ""`, tabrakan slug demo, proteksi kode demo `TW-DEMO0001`/`TW-DEMO0002`, zero-leak `track`), [schema.ts](file:///sdcard/temu_gift/apps-script/src/core/schema.ts) (`sanitizeCellForSheet`), [ratelimit.ts](file:///sdcard/temu_gift/apps-script/src/core/ratelimit.ts).
  - Layanan GAS: [turnstile.ts](file:///sdcard/temu_gift/apps-script/src/turnstile.ts), [drive.ts](file:///sdcard/temu_gift/apps-script/src/drive.ts) (`orders/<orderCode>` `ANYONE_WITH_LINK` `VIEW`, `payment-proofs/` `PRIVATE` `NONE`, `Drive.Files.remove`), [sheets.ts](file:///sdcard/temu_gift/apps-script/src/sheets.ts) (batch `getValues`/`setValues`, `LockService` dengan penjagaan atomik `CONFLICT_STATUS`/`CONFLICT_SLUG`/`QUOTA_EXCEEDED`, serta helper editor `cleanupLiveTestOrders`), [Code.ts](file:///sdcard/temu_gift/apps-script/src/Code.ts) (`phase: 2`, router 15 action).
- **Frontend Next.js 16 Static Export (`6 file / 68 tes Vitest lulus`, `next build --webpack` 10/10 rute):**
  - Kontrak & utilitas: [lib/api/types.ts](file:///sdcard/temu_gift/lib/api/types.ts), [lib/api/gas.ts](file:///sdcard/temu_gift/lib/api/gas.ts), [lib/slug.ts](file:///sdcard/temu_gift/lib/slug.ts), [lib/image.ts](file:///sdcard/temu_gift/lib/image.ts) (`browser-image-compression`, `useWebWorker: false`), [lib/order-schema.ts](file:///sdcard/temu_gift/lib/order-schema.ts).
  - Template `formSteps`: [templates/types.ts](file:///sdcard/temu_gift/templates/types.ts), [templates/birthday-story/index.ts](file:///sdcard/temu_gift/templates/birthday-story/index.ts) (6 langkah, `createEmptyContent`, `maxPhotos: 12`, siap dipakai ulang mode `admin` di Fase 3).
  - Komponen UI: [components/order/DynamicForm.tsx](file:///sdcard/temu_gift/components/order/DynamicForm.tsx), [PhotoUploader.tsx](file:///sdcard/temu_gift/components/order/PhotoUploader.tsx), [ThemePicker.tsx](file:///sdcard/temu_gift/components/order/ThemePicker.tsx), [MusicPicker.tsx](file:///sdcard/temu_gift/components/order/MusicPicker.tsx), [CustomSlugField.tsx](file:///sdcard/temu_gift/components/order/CustomSlugField.tsx), [TermsSummaryModal.tsx](file:///sdcard/temu_gift/components/order/TermsSummaryModal.tsx), [components/gift/Watermark.tsx](file:///sdcard/temu_gift/components/gift/Watermark.tsx).
  - Halaman & header: `app/pesan/{layout.tsx,sukses/page.tsx,[templateId]/page.tsx,[templateId]/OrderWizardClient.tsx}`, `app/kelola/{layout.tsx,page.tsx}` (termasuk fallback `onError` QRIS), `app/preview/{layout.tsx,page.tsx}`, `app/lacak/{layout.tsx,page.tsx}`, [public/_headers](file:///sdcard/temu_gift/public/_headers) (`X-Frame-Options: DENY`, `frame-ancestors 'none'`, `object-src 'none'`, `noindex` untuk `/pesan` & `/pesan/*`), [app/page.tsx](file:///sdcard/temu_gift/app/page.tsx).

---

## Hal yang Belum Selesai / Tindak Lanjut Segera

1. **Pembersihan 1 order sisa uji live (`TW-EX88RM6K`) & uji manual perangkat nyata oleh pemilik:**
   - Foto uji (`ast_kghet5h3ru3c`) sudah terhapus permanen lewat `deletePhoto`. Karena `clasp run` mengembalikan `Error code NOT_FOUND` (proyek Apps Script standar belum memakai Standard GCP Project), 1 baris uji `TW-EX88RM6K` + 1 file bukti bayar PNG 68-byte di folder privat `payment-proofs/` dapat dibersihkan lewat Apps Script Editor dengan menjalankan `cleanupLiveTestOrders(["TW-EX88RM6K"])` (atau sekalian setelah Anda selesai mencoba order baru di HP).
   - Buka `https://fase-2.temu-waktu-gift-spike.pages.dev/pesan/birthday-story`, coba alur lengkap di HP (Android Chrome, WhatsApp in-app browser, iOS Safari): isi draf + unggah 6 foto, refresh halaman, lihat `/pesan/sukses` + salin/Simpan ke WhatsApp, buka `/kelola`, cek `/preview` ber-watermark, unggah bukti bayar, cek `/lacak`, dan pastikan folder `payment-proofs/` di Google Drive tidak dapat dibuka secara incognito.
2. **Temuan Audit Keamanan Medium & Minor yang Aman Ditunda ke Fase 3 / Fase 5:**
   - `[MED-1]` Rate limit atomik (`LockService` singkat pada `unlock`/`createOrder`) + rate limit kegagalan auth pada `authorizeOrderAccess` dan rate limit pada `handleView`/`handleSaveOrder` (cocok digarap saat hardening Fase 3/5).
   - `[MED-2]` Tunda pemanggilan `createOrder` dari auto-mount `/pesan/birthday-story` hingga interaksi pertama pembeli, serta pasang widget Turnstile + whitelist CSP `https://challenges.cloudflare.com` sebelum mengisi `TURNSTILE_SECRET` (pra-rilis / Fase 5).
   - Minor dari review Task 5: `typeof Drive === "undefined"` guard dan filter `!candidate.isTrashed()` di `apps-script/src/drive.ts` (penting sebelum fitur hapus permanen & cron di Fase 3).
   - Minor dari review Task 6 & 9: tambah unit test khusus `lib/image.ts` & `lib/api/gas.ts`; pertimbangkan memecah sub-komponen internal `DynamicForm.tsx` saat menambah template ke-2 di Fase 4.
3. **Integrasi Branch (Opsi 1 aktif):** Tetap di branch `fase-2` hingga uji HP selesai sebelum merge ke `master`.

---

## Langkah Berikutnya (Fase 3 — Admin di Sheet, Cron, & Laporan)

Baca `docs/PRD.md` (Modul D, F), `docs/ARCHITECTURE.md` (§5, §7, §10), dan `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 3):
1. `onOpen` menu **"Temu Waktu"** di Google Sheet (`apps-script/src/admin.ts` + logika murni `core/` ber-TDD): *Setujui* (buat `public_id`, set `activated_at`/`expires_at`), *Tolak* (prompt alasan), *Perpanjang*, *Tangguhkan/Aktifkan kembali*, *Hapus permanen* (konfirmasi ganda + `Drive.Files.remove` + kosongkan PII), *Buat kode pengujian* — semua via `canTransition` + tulis tab `Audit`.
2. Tanda tangan admin (`?a=`, `ADMIN_SECRET`) untuk `admin_preview_link` dan mode edit admin di `/preview` & `/kelola` (`DynamicForm mode="admin"` sudah siap).
3. `cron.ts` + satu trigger harian idempoten (3 langkah FR-F1, pemrosesan batch < 6 menit, ringkasan ke `Audit`) + skrip rekonsiliasi file Drive yatim.
4. Action `report` + tab `Reports`, serta pastikan `getPublicConfig` membaca `Settings` & `Music` penuh.

---

## Suggested Skills (Untuk Sesi Berikutnya — Fase 3)

Mengacu pada `docs/SKILLS_WORKFLOW.md` §3 untuk Fase 3:
- `superpowers:writing-plans` → `docs/plans/fase-3.md`
- `superpowers:subagent-driven-development` (atau `superpowers:executing-plans`)
- `superpowers:test-driven-development` untuk logika admin, tanda tangan `?a=`, cron idempoten/batch, dan action `report` di `apps-script/src/core/`
- `superpowers:systematic-debugging` bila ada bug
- `superpowers:verification-before-completion`, `superpowers:requesting-code-review`, `superpowers:receiving-code-review`, `superpowers:finishing-a-development-branch`
- Audit keamanan read-only (`docs/ANTIGRAVITY_PROMPTS.md` §D) setelah Fase 3
- `mattpocock:improve-codebase-architecture` (checkpoint akhir Fase 3)
- `mattpocock:handoff` → `docs/handoff/fase-3.md`
