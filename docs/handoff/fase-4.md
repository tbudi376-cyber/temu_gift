# Handoff Fase 4 — Template Anniversary & Greeting Lite, Tema/Motion Lengkap, & Library Musik

**Tanggal:** 3 Desember 2026
**Cabang:** `fase-4` (basis: `master` @ `5aae807a`)
**Status Code Review:** **Approved** (`5aae807..3954f2c`, 0 Critical, 0 Important)
**Status Deploy Apps Script:** **Belum dijalankan** (`clasp push` menunggu konfirmasi pemilik)

---

## 1. Ringkasan Capaian Fase 4

1. **Validasi Backend Apps Script (`apps-script/`):**
   - `ORDERABLE_TEMPLATE_IDS` mendukung penuh `birthday-story`, `anniversary`, dan `greeting-lite`.
   - Kuota foto ditegakkan **12 foto** (`birthday-story` & `anniversary`) dan **4 foto** (`greeting-lite`) di validator, handler upload (`media.ts`, `order-handlers.ts`), serta penulisan atomik `sheets.ts`.
   - `handleDeletePhoto` menyelaraskan penghapusan foto untuk `birthday-story` (`polaroidPhotoIndex`) maupun `anniversary` (`timeline.items[].photoIndex`).
   - Helper `seedDefaultMusicTracks()` ditambahkan di `apps-script/src/sheets.ts` (diekspor di `Code.ts` & `build.mjs`, `phase: 4`) untuk menyemai lagu default secara idempoten ke tab `Music`.
2. **Template `anniversary` (`templates/anniversary/`):**
   - Skema Zod & server untuk 8 bagian (`loading`, `hook`, `hero`, `timeline` 3–8 momen dengan `photoIndex`, `gallery` opsional, `letter` <= 1500 karakter, `interactive` + `preClosing` opsional, `closing`).
   - Scroll storytelling dengan `gsap` + `ScrollTrigger` dimuat dinamis lewat `templates/anniversary/scroll-motion.ts` di balik `"use client"` `AnniversaryScrollLoader.tsx` (`next/dynamic` `{ ssr: false }`), cleanup `ctx.revert()`, dan bypass otomatis saat `prefers-reduced-motion` aktif.
   - Tombol **"Tidak"** penghindar di `InteractiveSection.tsx` aman di layar sentuh mobile & keyboard (arena sudut aman 360px, pindah saat hover mouse atau ketukan hingga 5 kali, lalu menetap ramah; `aria-live="polite"`). Lightbox `GallerySection.tsx` memiliki focus trap `Tab`/`Shift+Tab` dan navigasi `Escape`/panah.
   - `demoContent` 100% fiktif (Rani & Dito, lagu `tw-hangat-senja`) beserta 4 SVG orisinal di `public/demo/anniversary-*.svg`.
3. **Template `greeting-lite` (`templates/greeting-lite/`):**
   - Skema Zod & server (`occasion`, `cover`, `message` 1–900 karakter, `photos` maks 4, `closing`).
   - 4 scene ringan (`CoverScene`, `MessageScene`, `PhotosScene`, `ClosingScene`), **0 impor GSAP**, efek konfeti terikat pada `OCCASION_META` (**nol konfeti** untuk `maaf`, `terima_kasih`, dan `custom`).
   - `demoContent` 100% fiktif (Nadia & Fajar, `terima_kasih`, lagu `tw-langkah-manis`) beserta 2 SVG orisinal di `public/demo/greeting-*.svg`.
4. **Registrasi, Formulir Dinamis, Primitif Bersama, & Library Musik:**
   - `TEMPLATE_REGISTRY` dan `ORDERABLE_TEMPLATE_IDS` mengaktifkan ketiga template; `/demo/[templateId]` dan `/pesan/[templateId]` menghasilkan 3 halaman statis masing-masing, sementara `/g`, `/preview`, dan `/kelola` mendukung seluruh kombinasi 3 template × 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) × 3 gaya gerak (`calm`, `playful`, `cinematic`).
   - `GiftPrimitives.tsx` dan `UnlockScene.tsx` menyeragamkan tombol, bingkai media, kartu, dan footer di bawah `DESIGN.md` (merujuk 5 preset `TEMPLATES.md` §4).
   - `lib/template-form-adapter.ts` & `DynamicForm.tsx` menyatukan penyuntingan pembeli + admin (`?a=`), dengan paritas `syncContentAfterPhotoChange` terhadap `handleDeletePhoto`.
   - `MusicPicker.tsx` & `MusicPlayer.tsx` menampilkan pratinjau audio `<audio preload="none">` berbasis klik pengguna dan embed opsional, didukung 2 track MP3 CC0 buatan lokal (`public/music/hangat-senja.mp3` & `langkah-manis.mp3`) yang dicatat di `docs/ASSETS.md`.

---

## 2. Daftar Commit pada Cabang `fase-4`

- `6478cd0` — `feat(apps-script): add anniversary and greeting-lite validation and multi-template order support`
- `345f65a` — `feat(assets,apps-script): add original CC0 audio tracks, demo SVGs, and idempotent music seeder`
- `8b3965e` — `feat(schema): add zod schemas for anniversary and greeting-lite templates`
- `c23513e` — `fix(types): use AllTemplateId on TemplateDefinition and OrderWizardClientProps`
- `7bf4487` — `refactor(ui): extract shared UnlockScene, GiftPrimitives, and scroll presentation in SceneRunner`
- `8c04291` — `feat(template): add anniversary scroll template with dynamic GSAP and touch-friendly interactive scene`
- `7b04b16` — `fix(anniversary): add lightbox focus trap and minor accessibility polish`
- `1feafd7` — `feat(template): add lightweight greeting-lite template with occasion-aware effects and 4-photo cap`
- `0cf8095` — `feat(ui): register all 3 templates, generalize DynamicForm, and polish MusicPicker/MusicPlayer`
- `3954f2c` — `polish(ui): harmonize 3 templates with DESIGN.md presets and impeccable audit`
- Plus commit dokumentasi akhir (`docs/plans/fase-4.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-4.md`).

---

## 3. Hasil Verifikasi & Isolasi GSAP

| Pemeriksaan | Hasil | Detail Terukur |
|---|---|---|
| Apps Script `npm run test` | **LULUS** | **19 file / 347 tes** (Vitest) |
| Apps Script `npm run typecheck` | **LULUS** | `0` error |
| Apps Script `npm run build` | **LULUS** | `dist/Code.js` + `dist/appsscript.json` (`phase: 4`) |
| Frontend `npm run lint` | **LULUS** | `0` error |
| Frontend `npx tsc --noEmit` | **LULUS** | `0` error |
| Frontend `npm run test` | **LULUS** | **11 file / 110 tes** (Vitest) |
| Frontend `next build --webpack` | **LULUS** | **14/14 rute statis** termasuk `/demo/*`, `/pesan/*`, `/g`, `/preview`, `/kelola`, `/lacak`, `/pesan/sukses` |
| Isolasi chunk GSAP (`out/`) | **LULUS** | Chunk GSAP (`18`, `422`, `911`, `c15bf2b0`) bersifat async-only; **0** kemunculan di `out/demo/{birthday-story,greeting-lite}.html` dan `out/pesan/{birthday-story,greeting-lite}.html`; **0** impor statis `gsap` di sumber |
| Invarian Sanitasi (`out/` & sumber) | **LULUS** | `0` CDN di kode sumber, `0` `dangerouslySetInnerHTML`, `0` rahasia (`ADMIN_SECRET`/`HMAC_SECRET`/`TURNSTILE_SECRET`) di `out/`, `0` `@next/swc-wasm-nodejs` di `package.json` |
| Whole-branch Code Review | **Approved** | `5aae807..3954f2c`: 0 Critical, 0 Important, 7 Minor non-blocking |

---

## 4. Belum Diuji & Catatan Tindak Lanjut

1. **Deploy Apps Script (`clasp push`) & Seed Lagu Live:**
   - Jalankan `clasp push` (dan buat deployment Web App baru bila mengganti `@10`) **hanya setelah konfirmasi pemilik**.
   - Setelah push ke Apps Script, jalankan **`seedDefaultMusicTracks()`** di Apps Script Editor agar tab `Music` di Google Sheet berisi `tw-hangat-senja` dan `tw-langkah-manis` (dan tunggu maksimal 5 menit TTL cache `public_config_v1` bila sebelumnya sudah memanggil `getPublicConfig`).
2. **Uji Visual Browser & Perangkat Sentuh Nyata:**
   - Belum ada uji render Playwright/device nyata untuk 3 template × 5 preset tema × 3 gaya gerak (`calm`, `playful`, `cinematic`), uji sentuh arena tombol "Tidak" pada HP 360px, serta pemutaran audio nyata di Safari/Chrome mobile.
3. **Temuan Minor Non-Blocking (opsional untuk dirapikan bila sempat di Fase 5):**
   - Fallback `"Menulis catatan..."` (`LetterSection.tsx:160-177`) & `"Menulis pesan..."` (`MessageScene.tsx:129-144`) tidak pernah tercapai saat teks tidak kosong.
   - `apps-script/src/core/gift-validation.ts` (`:713-780, 1097-1147, 1248-1297`) dapat diekstrak ke helper pembungkus envelope bersama seperti `validateDraftCommonEnvelope`.
   - `apps-script/src/core/order-handlers.ts:1099` selalu memulai `Gifts.themeJson` draft baru dengan `DEFAULT_THEME` (`rose`) sementara `OrderWizardClient` memakai `template.defaultTheme` (menyamakan hingga autosave/simpan pertama berjalan).
   - Menambah uji batas karakter eksplisit Zod untuk `loading.text`, `hook.text`, `hero.cta`, `closing.headline` di `tests/anniversary-schema.test.ts` (saat ini sudah diuji di `apps-script/tests/gift-validation.test.ts`).

---

## 5. Panduan Fase 5 — Landing Page, Turnstile, Legal, & Peluncuran Produksi

Sesuai `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/ANTIGRAVITY_PROMPTS.md > bagian C > Fase 5`, dan `docs/SKILLS_WORKFLOW.md §3`:
- **Skill yang disarankan:**
  - `writing-plans` -> `docs/plans/fase-5.md`
  - `subagent-driven-development` (atau `executing-plans`) + `test-driven-development` (wajib untuk logika Turnstile di `apps-script/src/core/` & keamanan sebelum `createOrder`)
  - `impeccable` (`frontend-design` / `polish` / `audit` untuk landing page penuh, `/syarat`, `/privasi`, OG static & `sitemap.xml` / `robots.txt`)
  - `verification-before-completion`, `requesting-code-review`, `finishing-a-development-branch`, `handoff` -> `docs/handoff/fase-5.md`
- **Poin Kritis Fase 5:**
  - Tutup **`[MED-2]`** dari audit Fase 3: pasang widget Cloudflare Turnstile + verifikasi token server pada `createOrder` (dan fallback/graceful handling bila key uji/produksi dikonfigurasi via Script Properties & `.env.local`).
  - Lengkapi halaman landing publik, `/syarat`, `/privasi`, serta aset statis produksi (`og-default` sesuai `output: 'export'`, tanpa OG dinamis).
  - Pastikan semua halaman privat (`/pesan/*`, `/kelola`, `/preview`, `/lacak`, `/g`) tetap terlindungi header `X-Robots-Tag: noindex, nofollow` di `_headers`.
