# Handoff Fase 4 — Template Anniversary & Greeting Lite, Tema/Motion Lengkap, & Library Musik

**Tanggal:** 3–4 Desember 2026
**Cabang:** `fase-4` (basis: `master` @ `5aae807a`, dipertahankan sesuai Opsi 3)
**Status Code Review:** **Approved** (`5aae807..3954f2c`, 0 Critical, 0 Important)
**Status Deploy Live:**
- **Apps Script Web App:** **`@11`** (`AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa`, `phase: 4`)
- **Cloudflare Pages Preview:** `https://fase-4.temu-waktu-gift-spike.pages.dev` (`https://589f62b3.temu-waktu-gift-spike.pages.dev`)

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
   - `MusicPicker.tsx` & `MusicPlayer.tsx` menampilkan pratinjau audio `<audio preload="none">` berbasis klik pengguna dan embed opsional, didukung 2 track MP3 CC0 buatan lokal (`public/music/hangat-senja.mp3` & `langkah-manis.mp3`) yang dicatat di `docs/ASSETS.md`. Mode `library` mendukung auto-start sinkron satu kali pada ketukan tombol pembuka pertama (`requestStartGiftMusic()` di `AnniversaryScrollExperience` `handleStartStory` dan `SceneRunner` `handleNext`), gagal dengan tenang bila ditolak browser, dan tidak menyala ulang setelah dijeda manual maupun memicu mode `embed`.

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
- `4fd52eb` — `docs(fase-4): add plan, decisions, design alignment note, and handoff`
- `39fca8d` — `docs(fase-4): record live Apps Script @11 and Cloudflare Pages preview deploy`
- Plus commit perbaikan UX auto-start musik interaksi pertama (`MusicPlayer.tsx`, `SceneRunner.tsx`, `AnniversaryScrollExperience.tsx`, `tests/music-player-autostart.test.ts`, serta pembaruan `docs/DECISIONS.md` & `docs/handoff/fase-4.md` untuk deployment `589f62b3`).

---

## 3. Hasil Verifikasi & Isolasi GSAP

| Pemeriksaan | Hasil | Detail Terukur |
|---|---|---|
| Apps Script `npm run test` | **LULUS** | **19 file / 347 tes** (Vitest) |
| Apps Script `npm run typecheck` | **LULUS** | `0` error |
| Apps Script `npm run build` | **LULUS** | `dist/Code.js` + `dist/appsscript.json` (`phase: 4`) |
| Frontend `npm run lint` | **LULUS** | `0` error |
| Frontend `npx tsc --noEmit` | **LULUS** | `0` error |
| Frontend `npm run test` | **LULUS** | **12 file / 117 tes** (Vitest, termasuk `music-player-autostart.test.ts`) |
| Frontend `next build --webpack` | **LULUS** | **14/14 rute statis** termasuk `/demo/*`, `/pesan/*`, `/g`, `/preview`, `/kelola`, `/lacak`, `/pesan/sukses` |
| Isolasi chunk GSAP (`out/`) | **LULUS** | Chunk GSAP (`18`, `422`, `911`, `c15bf2b0`) bersifat async-only; **0** kemunculan di `out/demo/{birthday-story,greeting-lite}.html` dan `out/pesan/{birthday-story,greeting-lite}.html`; **0** impor statis `gsap` di sumber |
| Invarian Sanitasi (`out/` & sumber) | **LULUS** | `0` CDN di kode sumber, `0` `dangerouslySetInnerHTML`, `0` rahasia (`ADMIN_SECRET`/`HMAC_SECRET`/`TURNSTILE_SECRET`) di `out/`, `0` `@next/swc-wasm-nodejs` di `package.json` |
| Whole-branch Code Review | **Approved** | `5aae807..3954f2c`: 0 Critical, 0 Important, 7 Minor non-blocking |
| Deploy Apps Script `@11` & Smoke Test | **LULUS** | `clasp push --force` + `clasp deploy @11` (`AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa`), `GET/POST ping` (`phase: 4`), `getPublicConfig` (`3` template aktif, `musicTracks: []` sebelum seed) |
| Build `out/` (`NEXT_PUBLIC_API_URL` `@11`) | **LULUS** | `4` kecocokan ID `@11`, `0` ID `@10`, `0` rahasia, isolasi chunk GSAP tetap lulus |
| Cloudflare Pages Preview (`fase-4`) | **LULUS (`HTTP/2 200`)** | `https://fase-4.temu-waktu-gift-spike.pages.dev` (`589f62b3`, sebelumnya `9fe72cbf`); `/demo/*`, `/music/*.mp3` (`audio/mpeg`) & rute `9fe72cbf` lainnya mengembalikan `HTTP/2 200`, `DENY`, CSP `frame-ancestors 'none'`, dan `noindex, nofollow` |

---

## 4. Belum Diuji & Catatan Tindak Lanjut

1. **Seed Lagu Default di Google Sheet Live:**
   - Buka Apps Script Editor dari Google Sheet database (**Ekstensi > Apps Script**), jalankan fungsi **`seedDefaultMusicTracks()`** satu kali agar tab `Music` terisi `tw-hangat-senja` dan `tw-langkah-manis` (pastikan header baris 1 tab `Music` sudah ada dari `setupDatabase()`, dan tunggu maksimal 5 menit TTL cache `public_config_v1` agar daftar lagu muncul di `getPublicConfig` / `/pesan/*`).
2. **Uji Visual Browser & Perangkat Sentuh Nyata di HP (`fase-4.temu-waktu-gift-spike.pages.dev`):**
   - Uji langsung `/demo/anniversary`, `/demo/greeting-lite`, `/pesan/anniversary`, `/pesan/greeting-lite`, serta pratinjau/pemutar musik pada Android Chrome, WhatsApp in-app browser, & iOS Safari lintas 5 preset tema × 3 gaya gerak (`calm`, `playful`, `cinematic`), termasuk sentuh tombol "Tidak" pada 360px.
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
