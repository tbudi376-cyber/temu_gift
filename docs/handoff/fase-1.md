# Handoff Fase 1 — Fondasi + Template Birthday Story

**Tanggal:** 29 November 2026
**Status:** Fase 1 selesai; seluruh gerbang lokal (`lint`, `tsc`, Vitest 33 frontend + 122 Apps Script, `next build --webpack`, `esbuild` bundle), evaluasi UI `impeccable`, tinjauan kode akhir (`Approved`), deploy live Apps Script `@8`, seeding demo, uji live endpoint, dan preview Cloudflare Pages **LULUS**.
**Branch aktif:** `fase-1` (bercabang dari `master` di `ce1a510`; opsi integrasi branch diserahkan ke pemilik via `finishing-a-development-branch`).

---

## Ringkasan Pencapaian & Referensi Artefak

- **Rencana & Desain:** [docs/plans/fase-1.md](file:///sdcard/temu_gift/docs/plans/fase-1.md), [DESIGN.md](file:///sdcard/temu_gift/DESIGN.md) (token warna 5 preset, 3 font lokal, dan komponen dibekukan via `impeccable document`), [docs/ASSETS.md](file:///sdcard/temu_gift/docs/ASSETS.md), [docs/DECISIONS.md](file:///sdcard/temu_gift/docs/DECISIONS.md).
- **Backend Apps Script (`apps-script/`):**
  - Logika murni teruji Vitest (122/122 lulus): `apps-script/src/core/{crypto,status,codes,tokens,embed,ratelimit,gift-validation,envelope,handlers}.ts` dan `apps-script/tests/*.test.ts`.
  - Layanan GAS: `apps-script/src/{auth,sheets,drive,Code}.ts` dan `apps-script/build.mjs` (`ping` fase 1, `getPublicConfig` ter-cache 5 menit, `getGift` isolasi ketat gift terkunci, `unlock` rate limit 5/15m, `view` dedupe 30m + `LockService`, `seedDemoBirthdayStoryGifts()`, dan seluruh endpoint `spike_*` + `SPIKE_SECRET` telah dihapus).
  - Live deployment aktif: **`@8`** (`AKfycbwmqXXu16LaRk-WGS8HOcn0h3gOzLib9U640iZAUONfAp78c9BLqCLmUM68tLdWLUMXJA`).
- **Frontend Next.js 16 Static Export:**
  - Fondasi & utilitas (33/33 Vitest lulus): `vitest.config.ts`, `lib/{embed,themes}.ts`, `lib/api/{types,gas}.ts`, `app/{layout.tsx,globals.css}` (3 font lokal `Plus_Jakarta_Sans`, `Playfair_Display`, `Caveat` via `next/font/google`, 0 CDN), `templates/types.ts`, `components/gift/{ThemeProvider,SceneRunner,MusicPlayer}.tsx`.
  - Template `birthday-story`: `templates/birthday-story/{schema,demo,index}.ts`, `templates/birthday-story/scenes/{Unlock,Intro,Quiz,Letter,Finale}Scene.tsx` (credit `"Dibuat dengan Temu Waktu"`), `templates/index.ts`, 3 ilustrasi SVG orisinal fiktif di `public/demo/`.
  - Halaman: `app/g/{layout,page}.tsx` (`noindex`, layar pembuka bertema, `unlockToken` `sessionStorage`, `view` dedupe 30m), `app/demo/[templateId]/{page,DemoPlayerClient}.tsx` (`generateStaticParams`, tanpa panggilan `giftApi.view`), `app/page.tsx` (placeholder Fase 1 menuju `/demo/birthday-story`).
  - Preview Cloudflare Pages: `https://fase-1.temu-waktu-gift-spike.pages.dev` (mengarah ke Apps Script `@8`).

---

## Hal yang Belum Selesai / Tindak Lanjut Segera

1. **Uji manual perangkat nyata oleh pemilik:**
   - Buka `https://fase-1.temu-waktu-gift-spike.pages.dev/demo/birthday-story`, `/g/demo-sari-bimo`, dan `/g/demo-sari-kunci` (sandi: `bintang25`) pada Android Chrome, WhatsApp in-app browser, dan **iOS Safari** (termasuk cek `prefers-reduced-motion`, fokus/zoom input, dan tampilan 5 preset tema).
2. **Hardening minor yang aman ditunda ke awal Fase 2 (dari Code Review):**
   - `apps-script/src/Code.ts`: hapus cabang catch `RATE_LIMITED:` yang tidak terpakai dan kembalikan pesan `INTERNAL` generik sambil mencatat `rawMsg` ke `Logger.log`.
   - `apps-script/src/core/handlers.ts`: jadikan `hasHash !== hasSalt` di `inspectPasswordProtection` fail-closed (`INTERNAL`).
   - `apps-script/src/core/status.ts`: jadikan `expiresAt` non-kosong yang gagal di-parse (`NaN`) di `evaluateGiftAccess` fail-closed (`EXPIRED`).
   - `apps-script/src/core/tokens.ts`: validasi `secret.trim().length < 16` di `assertValidHmacSecret`.
   - `apps-script/src/sheets.ts`: perhatikan bahwa kode order demo `TW-DEMO0001`/`TW-DEMO0002` memakai `0`/`1` (di luar `ORDER_CODE_ALPHABET`); saat `/lacak/[kode]` di Fase 2 memakai `isValidOrderCode`, pastikan order demo tidak mengganggu atau sesuaikan bila perlu.
3. **Lingkungan lokal Android (FUSE `noexec`):** Tetap jalankan `npm run test`/`lint`/`tsc`/`next build --webpack` melalui cache f2fs `$HOME/.cache/temu_gift-exec` seperti terdokumentasi di `docs/DECISIONS.md`.

---

## Langkah Berikutnya (Fase 2 — Alur Order)

Baca `docs/PRD.md` (Modul B, C), `docs/ARCHITECTURE.md` (§4–§7), dan `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 2):
1. Terapkan pembersihan hardening minor di atas terlebih dahulu bila diinginkan sebelum menambah action baru.
2. Tambah `formSteps` pada `TemplateDefinition` & `birthdayStoryTemplate`, `DynamicForm`, `PhotoUploader` (kompresi klien `browser-image-compression`, maks 12, unggah berurutan + retry), `ThemePicker`, `MusicPicker`, password + hint, custom slug + cek ketersediaan.
3. Implementasikan action Apps Script Fase 2 (`createOrder`, `getOrder`, `saveOrder`, `submitOrder`, `uploadPhoto` dengan cek magic bytes & whitelist MIME, `deletePhoto`, `uploadPaymentProof` ke folder non-dibagikan, `track`, `getPreview` dengan token pembeli) beserta tes Vitest TDD.
4. Bangun halaman `/pesan/[templateId]` (verifikasi kompatibilitas sejajar dengan `app/pesan/sukses/page.tsx` di `output: 'export'` sesuai `docs/DECISIONS.md` #3), `/pesan/sukses`, `/kelola`, `/preview` (`Watermark` + `noindex`), dan `/lacak`.

---

## Suggested Skills (Untuk Sesi Berikutnya)

Mengacu pada `docs/SKILLS_WORKFLOW.md` §3 untuk Fase 2:
- `writing-plans` (superpowers) → `docs/plans/fase-2.md`
- `subagent-driven-development` (atau `executing-plans`) (superpowers)
- `test-driven-development` (superpowers) untuk token kelola, validasi slug, mesin status, upload/magic bytes, dan skema `zod`
- `impeccable` sub-perintah `onboard` (wizard form & layar kosong/status) dan `audit` (a11y, responsif)
- `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch` (superpowers)
- Setelah Fase 2 selesai: jalankan prompt **Audit keamanan** dari `docs/ANTIGRAVITY_PROMPTS.md` §D
- `handoff` (mattpocock) → `docs/handoff/fase-2.md`
