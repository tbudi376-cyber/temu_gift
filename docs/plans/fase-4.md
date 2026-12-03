# Rencana Implementasi Fase 4 — Template `anniversary` & `greeting-lite`, 5 Preset Tema + `MotionStyle`, & Library Musik

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:subagent-driven-development` (disarankan bila subagent tersedia) atau `superpowers:executing-plans` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk seluruh validasi `gift.json` & order di `apps-script/src/core/` (`gift-validation.ts`, `order-validation.ts`, `order-handlers.ts`, `media.ts`, `schema.ts`) serta skema `zod` frontend (`templates/anniversary/schema.ts`, `templates/greeting-lite/schema.ts`, `lib/order-schema.ts`, `lib/template-form-adapter.ts`), WAJIB memakai `superpowers:test-driven-development` (tes merah dulu → implementasi minimal → tes hijau). Untuk kualitas UI, jalankan sub-perintah `impeccable` sesuai urutan (`extract`, `layout`, `typeset`, `animate`, `distill`, `critique` → `polish`). Bila menemukan bug atau tes gagal, gunakan `superpowers:systematic-debugging`. Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Menambahkan template `anniversary` (gaya bercerita saat scroll dengan GSAP dimuat dinamis khusus template ini + tombol "tidak" ramah layar sentuh & keyboard) dan template `greeting-lite` (ucapan ringkas dengan `occasion` & batas maksimal 4 foto), mendaftarkan ketiganya di frontend dan Apps Script agar seluruh rute statis (`/demo/[templateId]`, `/pesan/[templateId]`, `/g`, `/preview`, `/kelola` mode pembeli & admin `?a=`) berjalan utuh pada seluruh 5 preset tema & 3 gaya gerak, serta melengkapi library musik (`public/music/` orisinal CC0, `seedDefaultMusicTracks()`, `MusicPicker`, & `MusicPlayer`).

**Architecture:** Validasi `gift.json` dan draf order diperluas di `apps-script/src/core/` dengan dispatcher murni `validateGiftContent(templateId, ...)` dan `validateDraftContent(templateId, ...)` sehingga `order-handlers.ts` (termasuk `handleUploadPhoto` kuota 12 vs 4, `handleDeletePhoto` penyesuaian `timeline.items[].photoIndex`, `handleSaveOrder`, `handleSubmitOrder`, dan `handleUploadPaymentProof`) serta `admin-actions.ts` (`createTestOrder`) melayani 3 template secara seragam tanpa menyentuh alur order/pembayaran/menu admin di luar kebutuhan template & musik. Di frontend Next.js 16 static export (`output: 'export'`, `trailingSlash: false`), komponen UI bersama (`UnlockScene`, `GiftPrimitives`) diekstrak ke `components/gift/`; `SceneRunner` mendukung `presentation: "steps" | "scroll"`; `gsap` & `gsap/ScrollTrigger` dari npm diimpor secara dinamis (`import("gsap")`) HANYA di `templates/anniversary/scroll-motion.ts` di dalam `useEffect` klien ketika `!prefers-reduced-motion` agar chunk `birthday-story` dan `greeting-lite` 0% memuat `gsap`. Formulir multi-template didukung oleh adapter murni `lib/template-form-adapter.ts` dan editor khusus `components/order/TemplateFieldEditors.tsx` yang dikonsumsi `DynamicForm` untuk mode pembeli maupun mode admin `?a=`.

**Tech Stack:** Next.js 16.4.6 (`output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`), React 19, TypeScript 5.9, Tailwind CSS v4, Zod v4, Framer Motion, GSAP 3 (npm, dynamic import khusus `anniversary`), `canvas-confetti`, `lucide-react`, Google Apps Script V8 (`esbuild`, `LockService`, `CacheService`), Vitest (frontend & Apps Script), `python3` + `ffmpeg` (`libmp3lame`) untuk pembuatan 2 file audio instrumental pendek orisinal CC0.

**Spec:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-3.md` (abaikan kesalahan judul bagian 5), `docs/TEMPLATES.md` (§2, §3, §4, §5, §6), `docs/ARCHITECTURE.md` (§2, §4, §8, §9, §10), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 4), `docs/SKILLS_WORKFLOW.md` (§3).

---

## Global Constraints

- **Lingkup ketat Fase 4 SAJA:** Kerjakan hanya template `anniversary`, template `greeting-lite`, registrasi 3 template + 5 preset tema + 3 `MotionStyle`, dan library musik + embed. **JANGAN** menyentuh alur order (`createOrder`, pembayaran, `/lacak`) atau menu admin Google Sheet kecuali yang diperlukan untuk mendukung template baru & daftar lagu; **JANGAN** mengerjakan halaman landing penuh, `/syarat`, `/privasi`, gambar OG, atau widget Turnstile Fase 5.
- **Static Export & Zero CDN:** `output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`. Tidak ada Route Handler, Server Action, middleware, `next/image` optimizer, atau `dangerouslySetInnerHTML`. Tidak ada script, CSS, atau font dari CDN; font hanya 3 pasangan lokal `next/font/google` (`Plus Jakarta Sans`, `Playfair Display`, `Caveat`).
- **Isolasi GSAP Wajib:** `gsap` dipasang dari npm dan **HANYA** diimpor secara dinamis (`import("gsap")`, `import("gsap/ScrollTrigger")`) di dalam modul klien `templates/anniversary/scroll-motion.ts`. Plugin didaftarkan di klien saja, dibersihkan dengan `ctx.revert()` di cleanup `useEffect`, dan dilewati total saat `prefers-reduced-motion`. Saat `next build`, wajib dibuktikan bahwa chunk halaman `birthday-story` dan `greeting-lite` tidak memuat `gsap`.
- **Aksesibilitas, Sentuhan & Gerak:** Seluruh 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) menjaga kontras WCAG AA (`>= 4,5:1`) dan non-teks `>= 3,0:1` tanpa warna hardcoded di komponen scene. Target sentuh minimal `44×44px` (`48px` untuk CTA/input utama), font input `>= 16px`. Tombol "tidak" yang menghindar pada `anniversary` WAJIB nyaman di layar sentuh mobile (touch) dan keyboard tanpa menjebak fokus. Semua animasi dan konfeti menghormati `prefers-reduced-motion`; `greeting-lite` dengan `occasion: "maaf"` dilarang menampilkan konfeti/partikel perayaan. Audio hanya diputar setelah klik eksplisit pengguna.
- **Hak Cipta & Privasi (Sanitasi Total):** DILARANG menyalin lagu berhak cipta, foto pribadi nyata, karakter pihak ketiga, atau teks dari repo lama. Semua `demoContent` 100% FIKTIF, semua ilustrasi SVG & audio MP3 di `public/demo/` dan `public/music/` orisinal bebas hak cipta (CC0/orisinal proyek) dan dicatat lengkap di `docs/ASSETS.md`.
- **Apps Script Core & Sheets:** Logika murni di `apps-script/src/core/` bebas `node:crypto`, `Buffer`, `atob`/`btoa`, dan `new URL()`. Semua penulisan ke Sheets dibungkus `LockService` dan batch (`getValues`/`setValues`). Skema 8 tab `SHEET_SCHEMAS` tidak diubah.
- **Bahasa & Kamus Domain:** Semua teks UI dalam Bahasa Indonesia santai namun sopan sesuai `CONTEXT.md`.
- **Lingkungan Android Lokal (FUSE `noexec`):** Jalankan `npm run test`, `npm run typecheck`, `npm run lint`, dan `NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack` melalui sinkronisasi cache f2fs `$HOME/.cache/temu_gift-exec` (lihat `docs/DECISIONS.md`).
- **Pemetaan Skill:** Jangan memakai paket `antislop` maupun `tdd` mattpocock. Baca `node_modules/next/dist/docs/` sebelum memakai API Next.js baru.

---

## Peta Struktur File Fase 4

| File | Aksi | Tanggung Jawab |
|---|---|---|
| `apps-script/src/core/gift-validation.ts` | Modify | Tambah tipe & validator penuh `validateAnniversaryContent`, `validateGreetingLiteContent`, `validateGiftContent`, `GREETING_OCCASIONS`, `OCCASION_DEFAULT_TITLES`, kuota foto 12 vs 4 |
| `apps-script/src/core/order-validation.ts` | Modify | Perluas `ORDERABLE_TEMPLATE_IDS` ke 3 template; tambah `createDefaultAnniversaryDraftContent`, `createDefaultGreetingLiteDraftContent`, `createDefaultDraftContent`, `validateAnniversaryDraftContent`, `validateGreetingLiteDraftContent`, `validateDraftContent` |
| `apps-script/src/core/order-handlers.ts` | Modify | Multi-template dispatch pada `createOrder`, `getOrder`, `saveOrder`, `submitOrder`, `uploadPhoto` (12 vs 4), `deletePhoto` (penyesuaian `timeline.items[].photoIndex`), `uploadPaymentProof`, `getPreview` |
| `apps-script/src/core/admin-actions.ts` | Modify | `createTestOrder` memakai `createDefaultDraftContent(rawTemplateId)` |
| `apps-script/src/core/schema.ts` | Modify | Tambah `DEFAULT_MUSIC_ROWS` untuk 2 track orisinal CC0 di `/music/` |
| `apps-script/src/sheets.ts` | Modify | Tambah helper editor idempoten `seedDefaultMusicTracks()` ber-`LockService` |
| `apps-script/src/Code.ts` & `apps-script/build.mjs` | Modify | `phase: 4`, ekspor & footer global `seedDefaultMusicTracks` |
| `apps-script/tests/*.test.ts` | Modify | Tes TDD Vitest untuk validasi 3 template, draf 3 template, kuota foto 4 vs 12, `deletePhoto` penyesuaian `photoIndex`, `createTestOrder`, `seedDefaultMusicTracks` |
| `public/music/hangat-senja.mp3` & `public/music/langkah-manis.mp3` | Create | 2 berkas audio instrumental pendek orisinal bebas hak cipta (CC0, sintesis lokal via Python + `ffmpeg`) |
| `public/demo/anniversary-*.svg` (4) & `public/demo/greeting-*.svg` (2) | Create | 6 ilustrasi vektor SVG orisinal tanpa karakter pihak ketiga & tanpa data pribadi nyata |
| `docs/ASSETS.md` | Modify | Catat 6 ilustrasi SVG demo baru + 2 file audio MP3 orisinal CC0 + panduan seed tab `Music` |
| `package.json` & `package-lock.json` | Modify | Tambah dependensi `gsap` dari npm |
| `templates/shared-schema.ts` | Create | Helper Zod bersama (`MAX_CONTENT_JSON_CHARS`, string trimmer, `musicSchema`, `photoSchema`, guard ukuran JSON 50.000 char) |
| `templates/types.ts` | Modify | `TEMPLATE_IDS` (3 template), `FORM_FIELD_TYPES` baru, `presentation?: "steps" \| "scroll"`, `scrollComponent`, `defaultTheme`, `demoMusicTrack` |
| `templates/anniversary/schema.ts` | Create | Skema Zod `anniversaryContentSchema` & tipe `AnniversaryContent` |
| `templates/anniversary/scroll-motion.ts` | Create | Helper GSAP dinamis (`import("gsap")`, `import("gsap/ScrollTrigger")`) klien-only + `MotionStyle` + `ctx.revert()` + `prefers-reduced-motion` |
| `templates/anniversary/scenes/*.tsx` | Create | 7 sub-komponen scene (`LoadingHookStage`, `HeroSection`, `TimelineSection`, `GallerySection`, `LetterSection`, `InteractiveSection`, `ClosingSection`) + `AnniversaryScrollExperience.tsx` |
| `templates/anniversary/demo.ts` & `index.ts` | Create | `demoContent` 100% fiktif, `demoPhotoUrls`, `demoMusicTrack`, `formSteps`, `createEmptyContent`, `anniversaryTemplate` |
| `templates/greeting-lite/schema.ts` | Create | Skema Zod `greetingLiteContentSchema`, `GREETING_OCCASIONS`, `OCCASION_META`, `getGreetingOccasionMeta` (tanpa konfeti untuk `maaf`), `GreetingLiteContent` |
| `templates/greeting-lite/scenes/*.tsx` | Create | 4 scene ringan (`CoverScene`, `MessageScene`, `PhotosScene`, `ClosingScene`) |
| `templates/greeting-lite/demo.ts` & `index.ts` | Create | `demoContent` 100% fiktif, `demoPhotoUrls`, `formSteps`, `createEmptyContent`, `greetingLiteTemplate` (`maxPhotos: 4`) |
| `templates/index.ts` | Modify | Daftarkan 3 template di `TEMPLATE_REGISTRY`; ekspor `AnyGiftContent` & `RegisteredTemplate` |
| `components/gift/UnlockScene.tsx` | Create | Ekstrak `UnlockScene` lintas-template (tetap re-export di `templates/birthday-story/scenes/UnlockScene.tsx`) |
| `components/gift/GiftPrimitives.tsx` | Create | Primitif UI bersama (`GiftPrimaryButton`, `GiftSecondaryButton`, `GiftPaperCard`, `GiftMediaFrame`, `GiftBrandFooter`) mengacu 5 preset `DESIGN.md` |
| `components/gift/SceneRunner.tsx` | Modify | Dukung `presentation: "steps" \| "scroll"` (tetap panggil `onFirstSceneStart` dan `onRestart`) |
| `components/gift/MusicPlayer.tsx` & `components/order/MusicPicker.tsx` | Modify | Poles UX pratinjau Play/Stop + reset `currentTime` + mood/durasi + aksesibilitas |
| `lib/order-schema.ts` & `lib/template-form-adapter.ts` | Modify/Create | `createOrderSubmitSchema(contentSchema)` dan adapter murni normalisasi, getter/setter field teks, validasi per-step, & pemetaan error Zod -> `stepId` lintas 3 template |
| `components/order/TemplateFieldEditors.tsx` | Create | Editor field khusus `timeline_editor`, `gallery_toggle`, `letter_text_editor`, `interactive_editor`, `occasion_picker`, `photos_toggle` |
| `components/order/PhotoUploader.tsx` & `DynamicForm.tsx` | Modify | `enablePolaroidSelection`, penegakan kuota 4 vs 12, dukungan penuh 3 template (mode pembeli & mode admin `?a=`), sinkronisasi hapus foto -> `timeline.items[].photoIndex` |
| `app/demo/[templateId]/DemoPlayerClient.tsx`, `app/pesan/[templateId]/OrderWizardClient.tsx`, `app/g/page.tsx`, `app/preview/page.tsx`, `app/kelola/page.tsx`, `app/page.tsx` | Modify | Dukungan penuh 3 template (`AnyGiftContent`, `demoMusicTrack`, `UnlockScene` bersama, pesan fallback netral, tautan minimalis 3 template di `/`) |
| `tests/*.test.ts` | Create/Modify | Tes TDD Vitest frontend untuk `anniversary-schema`, `greeting-lite-schema`, `template-form-adapter`, `template-registry`, `order-schema` |
| `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-4.md` | Modify/Create | Pembekuan primitif/komponen baru di `DESIGN.md` (tetap rujuk 5 preset), catatan keputusan & bukti verifikasi Fase 4, dan handoff Fase 4 |

---

## Rincian Tugas (Task-by-Task)

### Task 0: Persiapan Branch & Verifikasi Baseline

**Files:**
- Tidak ada berkas kode diubah; persiapan branch `fase-4` dari `master`.

- [ ] **Step 1: Buat branch `fase-4` dari `master` bersih**
  - Run: `git checkout -b fase-4`
  - Expected: `Switched to a new branch 'fase-4'` dengan `git status` bersih.

- [ ] **Step 2: Jalankan baseline test (Apps Script & Frontend) lewat cache eksekusi Android**
  - Sinkronkan workspace ke `$HOME/.cache/temu_gift-exec` (menjaga `node_modules`), lalu jalankan:
    - Apps Script: `npm run test` → Expected: 19 file / 325 tes PASS.
    - Frontend: `npm run test` → Expected: 8 file / 78 tes PASS.

---

### Task 1: Validasi `gift.json` & Order Multi-Template di Apps Script Core (TDD)

**Files:**
- Modify: `apps-script/src/core/gift-validation.ts`
- Modify: `apps-script/src/core/order-validation.ts`
- Modify: `apps-script/src/core/order-handlers.ts`
- Modify: `apps-script/src/core/admin-actions.ts`
- Test: `apps-script/tests/gift-validation.test.ts`, `apps-script/tests/order-validation.test.ts`, `apps-script/tests/order-handlers.test.ts`, `apps-script/tests/admin-actions.test.ts`, `apps-script/tests/media.test.ts`

**Interfaces:**
- Produces in `apps-script/src/core/gift-validation.ts`:
  - `MAX_BIRTHDAY_STORY_PHOTOS = 12`, `MAX_ANNIVERSARY_PHOTOS = 12`, `MAX_GREETING_LITE_PHOTOS = 4`
  - `GREETING_OCCASIONS = ["ulang_tahun", "anniversary", "terima_kasih", "selamat", "maaf", "semangat", "custom"] as const`
  - `type GreetingOccasion = (typeof GREETING_OCCASIONS)[number]`
  - `OCCASION_DEFAULT_TITLES: Readonly<Record<GreetingOccasion, string>>`
  - `AnniversaryGiftContent`, `AnniversaryScenes`, `AnniversaryTimelineItem`, `AnniversaryValidationResult`
  - `GreetingLiteGiftContent`, `GreetingLiteScenes`, `GreetingLiteValidationResult`
  - `type AnyGiftContent = BirthdayStoryGiftContent | AnniversaryGiftContent | GreetingLiteGiftContent`
  - `validateAnniversaryContent(raw: unknown, options?: { allowedAssetIds?: ReadonlySet<string> }): AnniversaryValidationResult`
  - `validateGreetingLiteContent(raw: unknown, options?: { allowedAssetIds?: ReadonlySet<string> }): GreetingLiteValidationResult`
  - `validateGiftContent(templateId: string, raw: unknown, options?: { allowedAssetIds?: ReadonlySet<string> }): { ok: true; value: AnyGiftContent } | { ok: false; errors: string[] }`
- Produces in `apps-script/src/core/order-validation.ts`:
  - `ORDERABLE_TEMPLATE_IDS = ["birthday-story", "anniversary", "greeting-lite"] as const`
  - `createDefaultAnniversaryDraftContent(): AnniversaryGiftContent`
  - `createDefaultGreetingLiteDraftContent(): GreetingLiteGiftContent`
  - `createDefaultDraftContent(templateId: OrderableTemplateId): AnyGiftContent`
  - `validateAnniversaryDraftContent(raw: unknown, opts?: { allowedAssetIds?: ReadonlySet<string> }): AnniversaryValidationResult`
  - `validateGreetingLiteDraftContent(raw: unknown, opts?: { allowedAssetIds?: ReadonlySet<string> }): GreetingLiteValidationResult`
  - `validateDraftContent(templateId: string, raw: unknown, opts?: { allowedAssetIds?: ReadonlySet<string> }): { ok: true; value: AnyGiftContent } | { ok: false; errors: string[] }`

- [ ] **Step 1: Tulis tes merah (failing tests) untuk validasi penuh & draf `anniversary` dan `greeting-lite`, `ORDERABLE_TEMPLATE_IDS`, kuota foto 4 vs 12, dan `deletePhoto` penyesuaian `photoIndex`**
  - Di `apps-script/tests/gift-validation.test.ts`:
    - `validateAnniversaryContent`:
      - Menerima payload valid dengan 3..8 item `timeline`, `photoIndex: null` dan `photoIndex: 0..photos.length-1`, `gallery`, `letter` (`enabled: true` 1..1500 char & `enabled: false` kosong), `interactive` (`enabled: true` & `enabled: false`), `closing`, `photos` maks 12.
      - Menolak `timeline.items.length < 3` (2 item) dan `> 8` (9 item).
      - Menolak `photoIndex` di luar rentang (`>= photos.length`, negatif, bukan integer, atau non-null saat `photos` kosong).
      - Menolak `letter.enabled === true` dengan `text` kosong atau `> 1500` char; menerima `letter.enabled === false` dengan `text: ""`.
      - Menolak `interactive.enabled === true` bila `question`/`yesLabel`/`noLabel`/`afterYes` kosong atau melebihi batas (`100`/`24`/`24`/`120`); menerima `interactive.enabled === false` dengan field kosong.
      - Menolak `photos.length > 12`, `assetId` tidak ada di `allowedAssetIds`, `loading.text > 60`, `hook.text > 80`, `hero.title > 60`/`subtitle > 140`/`cta > 24`, `closing.headline > 50`/`date > 30`/`message > 120`, dan total JSON `> 50_000` char.
    - `validateGreetingLiteContent`:
      - Menerima seluruh 7 nilai `occasion` (`ulang_tahun`, `anniversary`, `terima_kasih`, `selamat`, `maaf`, `semangat`, `custom`).
      - Mengisi `cover.title` otomatis dari `OCCASION_DEFAULT_TITLES[occasion]` saat `cover.title` kosong (`""` atau spasi), dan menolak bila `> 50` char.
      - Menolak `occasion` di luar daftar, `message.text` kosong atau `> 900` char, `closing.text > 100`, `closing.signature > 60`.
      - Menolak `photos.length > 4` (5 foto) dan menerima 0..4 foto dengan validasi `allowedAssetIds`.
    - `validateGiftContent`: dispatch tepat ke ketiga template dan menolak `templateId` tidak dikenal.
  - Di `apps-script/tests/order-validation.test.ts`:
    - Uji `ORDERABLE_TEMPLATE_IDS` berisi `["birthday-story", "anniversary", "greeting-lite"]` dan `isOrderableTemplateId` menerima ketiganya serta menolak `"sukses"`/`"unknown"`.
    - Uji `createDefaultDraftContent("anniversary")` dan `createDefaultDraftContent("greeting-lite")` lulus `validateDraftContent(...)`.
    - Uji `validateAnniversaryDraftContent` mengizinkan teks kosong & `timeline.items` 0..8, tapi menolak `photos.length > 12`, `timeline.items.length > 8`, `photoIndex` out-of-range, atau `letter.text > 1500`.
    - Uji `validateGreetingLiteDraftContent` mengizinkan teks kosong, tapi menolak `photos.length > 4` atau `message.text > 900`.
  - Di `apps-script/tests/order-handlers.test.ts`:
    - Uji `handleCreateOrder` berhasil untuk `"anniversary"` dan `"greeting-lite"` dengan `contentJson` awal sesuai template.
    - Uji `handleSaveOrder`, `handleSubmitOrder`, dan `handleUploadPaymentProof` penuh untuk order `"anniversary"` dan `"greeting-lite"`.
    - Uji `handleUploadPhoto` untuk order `"greeting-lite"` berhasil hingga foto ke-4 dan **menolak foto ke-5** dengan `INVALID_INPUT` (`Maksimal 4 foto untuk template ini.`), sementara `"anniversary"` menerima hingga 12 foto.
    - Uji `handleDeletePhoto` pada order `"anniversary"` yang memiliki 3 foto dan `timeline.items` dengan `photoIndex: [0, 1, 2, null]`: saat foto indeks `1` dihapus, `photoIndex` otomatis berubah menjadi `[0, null, 1, null]` di `Gifts.contentJson`!
  - Di `apps-script/tests/admin-actions.test.ts`:
    - Uji `createTestOrder(deps, { templateId: "anniversary" })` dan `{ templateId: "greeting-lite" }` menyimpan `contentJson` default sesuai template masing-masing.
  - Di `apps-script/tests/media.test.ts`:
    - Pastikan `getMaxPhotosForTemplate("birthday-story") === 12`, `getMaxPhotosForTemplate("anniversary") === 12`, `getMaxPhotosForTemplate("greeting-lite") === 4`.

- [ ] **Step 2: Jalankan tes Apps Script dan pastikan tes baru GAGAL (merah)**
  - Run: `npm run test` di `$HOME/.cache/temu_gift-exec/apps-script` (setelah sync kode).
  - Expected: FAIL pada fungsi/ekspor baru yang belum diimplementasikan.

- [ ] **Step 3: Implementasikan validasi multi-template di `gift-validation.ts`, `order-validation.ts`, `order-handlers.ts`, dan `admin-actions.ts`**
  - `gift-validation.ts`:
    - Re-use helper internal (`validateMetaForTemplate`, `validateRecipient`, `validateSender`, `validateMusic`, `validatePhotosWithLimit(rawPhotos, maxPhotos, allowedAssetIds, errors)`) sehingga tidak ada duplikasi.
    - Implementasikan `validateAnniversaryContent`, `validateGreetingLiteContent`, dan `validateGiftContent`.
  - `order-validation.ts`:
    - Perluas `ORDERABLE_TEMPLATE_IDS = ["birthday-story", "anniversary", "greeting-lite"] as const`.
    - Implementasikan `createDefaultAnniversaryDraftContent`, `createDefaultGreetingLiteDraftContent`, `createDefaultDraftContent`, `validateAnniversaryDraftContent`, `validateGreetingLiteDraftContent`, dan `validateDraftContent`.
  - `order-handlers.ts`:
    - Ganti `parseStoredContent(rawContentJson)` -> `parseStoredContent(rawContentJson, templateId)`.
    - Ganti `mergeBirthdayStoryContent` -> `mergeTemplateContent(templateId, existing, incoming)` yang melakukan deep-merge key `scenes` sesuai template (`birthday-story`: `intro|quiz|letter|finale`; `anniversary`: `loading|hook|hero|timeline|gallery|letter|interactive|closing`; `greeting-lite`: `cover|message|photos|closing` + `occasion`).
    - Gunakan `validateGiftContent(order.templateId, ...)` dan `validateDraftContent(order.templateId, ...)` di `validateAndMergeOrderPayload` dan `handleUploadPaymentProof`.
    - Di `handleDeletePhoto`: temukan `deletedIdx` sebelum memfilter `content.photos`; perbarui `scenes.finale.polaroidPhotoIndex` untuk `birthday-story`, dan sesuaikan `scenes.timeline.items[].photoIndex` (`=== deletedIdx -> null`, `> deletedIdx -> idx - 1`, `< 0 || >= nextPhotos.length -> null`) untuk `anniversary`.
  - `admin-actions.ts`:
    - Di `createTestOrder`: gunakan `createDefaultDraftContent(rawTemplateId)`.

- [ ] **Step 4: Jalankan tes & typecheck Apps Script untuk verifikasi HIJAU**
  - Run: `npm run test && npm run typecheck` di `$HOME/.cache/temu_gift-exec/apps-script`.
  - Expected: Seluruh tes PASS dan 0 error TypeScript.

- [ ] **Step 5: Commit**
  - `git add apps-script/src/core apps-script/tests`
  - `git commit -m "feat(apps-script): add anniversary and greeting-lite validation and multi-template order support"`

---

### Task 2: Aset Audio Orisinal CC0, Ilustrasi SVG Orisinal, `seedDefaultMusicTracks()`, & `docs/ASSETS.md` (TDD)

**Files:**
- Create: `public/music/hangat-senja.mp3`
- Create: `public/music/langkah-manis.mp3`
- Create: `public/demo/anniversary-coffee.svg`
- Create: `public/demo/anniversary-rain.svg`
- Create: `public/demo/anniversary-hill.svg`
- Create: `public/demo/anniversary-lantern.svg`
- Create: `public/demo/greeting-tea.svg`
- Create: `public/demo/greeting-bouquet.svg`
- Modify: `apps-script/src/core/schema.ts`
- Modify: `apps-script/src/sheets.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/build.mjs`
- Modify: `docs/ASSETS.md`
- Test: `apps-script/tests/schema.test.ts`, `apps-script/tests/services.test.ts`

**Interfaces:**
- Produces in `apps-script/src/core/schema.ts`:
  - `DEFAULT_MUSIC_ROWS: readonly (readonly [string, string, string, string, string, string, string, number, boolean])[]` dengan 2 track:
    - `["tw-hangat-senja", "Hangat Senja", "Temu Waktu Studio", "CC0 1.0 / Orisinal Temu Waktu Gift", "https://creativecommons.org/publicdomain/zero/1.0/", "/music/hangat-senja.mp3", "Hangat & Tenang", 16, true]`
    - `["tw-langkah-manis", "Langkah Manis", "Temu Waktu Studio", "CC0 1.0 / Orisinal Temu Waktu Gift", "https://creativecommons.org/publicdomain/zero/1.0/", "/music/langkah-manis.mp3", "Ceria & Ringan", 14, true]`
- Produces in `apps-script/src/sheets.ts` (diekspor di `Code.ts` & didaftarkan di `build.mjs`):
  - `seedDefaultMusicTracks(): SeedMusicReport` (`{ ok: true; added: number; skipped: string[]; timestamp: string }`) — idempoten ber-`LockService`, hanya menambah baris `DEFAULT_MUSIC_ROWS` yang `track_id`-nya belum ada di tab `Music`.

- [ ] **Step 1: Tulis tes merah di `apps-script/tests/schema.test.ts` dan `apps-script/tests/services.test.ts`**
  - Di `schema.test.ts`: uji `DEFAULT_MUSIC_ROWS` memiliki 2 baris berkolom 9 sesuai header `Music`, `file_path` diawali `/music/` dan berakhiran `.mp3`, `duration_sec > 0`, `is_active === true`, serta `license_source` & `license_url` tidak kosong.
  - Di `services.test.ts`: uji `seedDefaultMusicTracks()` memakai `LockService`, menambahkan 2 baris saat tab `Music` kosong, dan idempoten (`added: 0, skipped: ["tw-hangat-senja", "tw-langkah-manis"]`) saat dipanggil kedua kali tanpa menimpa baris lama. Juga perbarui tes `doGet`/`doPost` `ping` bila memeriksa `phase: 4`.

- [ ] **Step 2: Jalankan tes Apps Script dan verifikasi GAGAL (merah)**
  - Run: `npm run test` di `$HOME/.cache/temu_gift-exec/apps-script`.
  - Expected: FAIL pada `DEFAULT_MUSIC_ROWS` / `seedDefaultMusicTracks`.

- [ ] **Step 3: Buat 2 berkas audio MP3 instrumental orisinal CC0 dan 6 ilustrasi SVG orisinal**
  - Jalankan skrip Python sementara di `/data/user/0/com.agy/files/.gemini/antigravity-app/brain/34d319e3-ecee-43af-9f85-d4865d3022a9/scratch/gen_music.py` (jangan simpan di repo) yang mensintesis melodi + akor piano/music-box lembut (harmoni mayor hangat dengan envelope ADSR + fade-in/out mulus agar loop nyaman) ke WAV 44.1 kHz, lalu encode via `ffmpeg -y -i ... -c:a libmp3lame -b:a 96k public/music/hangat-senja.mp3` (16 detik) dan `public/music/langkah-manis.mp3` (14 detik). Verifikasi ukuran tiap file `< 250 KB` dan durasi aktual cocok dengan `DEFAULT_MUSIC_ROWS`.
  - Buat 6 berkas SVG orisinal bersih (`viewBox="0 0 800 600"`, tanpa teks personal, tanpa karakter pihak ketiga, tanpa `<script>` atau URL eksternal):
    - `public/demo/anniversary-coffee.svg`
    - `public/demo/anniversary-rain.svg`
    - `public/demo/anniversary-hill.svg`
    - `public/demo/anniversary-lantern.svg`
    - `public/demo/greeting-tea.svg`
    - `public/demo/greeting-bouquet.svg`

- [ ] **Step 4: Implementasikan `DEFAULT_MUSIC_ROWS`, `seedDefaultMusicTracks()`, `phase: 4`, `build.mjs`, dan perbarui `docs/ASSETS.md`**
  - Tambah `DEFAULT_MUSIC_ROWS` di `apps-script/src/core/schema.ts`.
  - Implementasikan `seedDefaultMusicTracks()` di `apps-script/src/sheets.ts` dengan `LockService.getScriptLock().tryLock(15_000)` + batch `setValues`.
  - Update `phase: 4` & ekspor `seedDefaultMusicTracks` di `apps-script/src/Code.ts`, serta tambah wrapper global di `apps-script/build.mjs`.
  - Perbarui `docs/ASSETS.md` dengan daftar 6 ilustrasi SVG baru, 2 file MP3 orisinal CC0 (`public/music/`), dan panduan singkat menambah lagu/menjalankan `seedDefaultMusicTracks()` di Apps Script Editor.

- [ ] **Step 5: Verifikasi tes & build Apps Script HIJAU lalu Commit**
  - Run: `npm run test && npm run typecheck && npm run build` di `$HOME/.cache/temu_gift-exec/apps-script`.
  - Expected: PASS, `dist/Code.js` mengekspor `seedDefaultMusicTracks`.
  - `git add public/music public/demo docs/ASSETS.md apps-script/src apps-script/build.mjs apps-script/tests`
  - `git commit -m "feat(assets,apps-script): add original CC0 audio tracks, demo SVGs, and idempotent music seeder"`

---

### Task 3: Skema Zod Frontend `anniversary` & `greeting-lite` + Helper Skema Bersama (TDD)

**Files:**
- Create: `templates/shared-schema.ts`
- Modify: `templates/birthday-story/schema.ts` (opsional pakai helper dari `shared-schema.ts` sambil menjaga perilaku 100% identik)
- Create: `templates/anniversary/schema.ts`
- Create: `templates/greeting-lite/schema.ts`
- Modify: `templates/types.ts`
- Modify: `lib/order-schema.ts`
- Test: `tests/anniversary-schema.test.ts`, `tests/greeting-lite-schema.test.ts`, `tests/order-schema.test.ts`

**Interfaces:**
- Produces in `templates/anniversary/schema.ts`:
  - `anniversaryContentSchema` (`z.ZodType<AnniversaryContent, unknown>`)
  - `type AnniversaryContent`, `type AnniversaryTimelineItem`
- Produces in `templates/greeting-lite/schema.ts`:
  - `GREETING_OCCASIONS = ["ulang_tahun", "anniversary", "terima_kasih", "selamat", "maaf", "semangat", "custom"] as const`
  - `type GreetingOccasion = (typeof GREETING_OCCASIONS)[number]`
  - `OCCASION_DEFAULT_TITLES: Readonly<Record<GreetingOccasion, string>>`
  - `export interface GreetingOccasionMeta { id: GreetingOccasion; label: string; badge: string; defaultTitle: string; allowConfetti: boolean; tone: "celebratory" | "warm" | "sincere"; }`
  - `getGreetingOccasionMeta(occasion: GreetingOccasion): GreetingOccasionMeta` (menjamin `maaf` memiliki `allowConfetti: false` dan `tone: "sincere"`)
  - `greetingLiteContentSchema` (`z.ZodType<GreetingLiteContent, unknown>`)
  - `type GreetingLiteContent`
- Produces in `lib/order-schema.ts`:
  - `createOrderSubmitSchema<T>(contentSchema: z.ZodType<T, unknown>)` (tetap mempertahankan `orderSubmitSchema` untuk kompatibilitas tes lama).

- [ ] **Step 1: Tulis tes merah di `tests/anniversary-schema.test.ts`, `tests/greeting-lite-schema.test.ts`, dan `tests/order-schema.test.ts`**
  - `tests/anniversary-schema.test.ts`:
    - Uji validasi sukses (3..8 `timeline.items`, `photoIndex: null` dan `photoIndex` valid, normalisasi `embedUrl` Spotify/YouTube, `letter` & `interactive` aktif maupun nonaktif, `photos` maks 12).
    - Uji penolakan: `timeline.items` 2 item & 9 item, `photoIndex` negatif / non-integer / `>= photos.length` / non-null saat `photos` kosong, `letter.enabled: true` dengan `text: ""` atau `> 1500` char, `interactive.enabled: true` dengan `question`/`yesLabel`/`noLabel`/`afterYes` kosong atau melebihi batas, `photos` 13 item, `JSON.stringify > 50_000`.
    - Uji paritas: payload valid & invalid utama memberikan hasil `ok` yang identik antara `anniversaryContentSchema` (frontend Zod) dan `validateAnniversaryContent` (Apps Script core).
  - `tests/greeting-lite-schema.test.ts`:
    - Uji seluruh 7 `occasion`, fallback `cover.title` otomatis dari `OCCASION_DEFAULT_TITLES[occasion]` saat kosong, batas `message.text` `1..900`, `photos` maks **4** (tolak 5 foto), `closing.text <= 100`, `closing.signature <= 60`.
    - Uji `getGreetingOccasionMeta("maaf").allowConfetti === false` dan `tone === "sincere"`, sementara `ulang_tahun`, `anniversary`, `selamat`, `semangat` memiliki `allowConfetti === true`.
    - Uji paritas hasil validasi dengan `validateGreetingLiteContent` (Apps Script core).
  - `tests/order-schema.test.ts`:
    - Uji `createOrderSubmitSchema(anniversaryContentSchema)` dan `createOrderSubmitSchema(greetingLiteContentSchema)`.

- [ ] **Step 2: Jalankan tes frontend dan pastikan tes baru GAGAL (merah)**
  - Run: `npm run test` di `$HOME/.cache/temu_gift-exec`.
  - Expected: FAIL karena file skema baru belum ada.

- [ ] **Step 3: Implementasikan `templates/shared-schema.ts`, `templates/anniversary/schema.ts`, `templates/greeting-lite/schema.ts`, pembaruan `templates/types.ts`, dan `lib/order-schema.ts`**
  - Di `templates/types.ts`:
    - Perluas `TEMPLATE_IDS = ["birthday-story", "anniversary", "greeting-lite"] as const`.
    - Tambah tipe field baru di `FORM_FIELD_TYPES`: `"timeline_editor"`, `"gallery_toggle"`, `"letter_text_editor"`, `"interactive_editor"`, `"occasion_picker"`, `"photos_toggle"`.
    - Tambah properti opsional pada `TemplateDefinition<TContent>`:
      - `presentation?: "steps" | "scroll"`
      - `scrollComponent?: ComponentType<ScrollExperienceProps<TContent>>`
      - `defaultTheme?: GiftThemeConfig`
      - `demoMusicTrack?: PublicMusicTrack | null`
    - Definisikan `ScrollExperienceProps<TContent>` (`content`, `theme`, `photoUrls`, `onFirstSceneStart?`, `onRestart?`).
  - Pastikan semua pesan error Zod berbahasa Indonesia dan sepadan dengan `apps-script/src/core/gift-validation.ts`.

- [ ] **Step 4: Jalankan tes & typecheck frontend untuk verifikasi HIJAU lalu Commit**
  - Run: `npm run test && npx tsc --noEmit` di `$HOME/.cache/temu_gift-exec`.
  - Expected: PASS (seluruh tes lama + baru hijau).
  - `git add templates/shared-schema.ts templates/types.ts templates/birthday-story/schema.ts templates/anniversary/schema.ts templates/greeting-lite/schema.ts lib/order-schema.ts tests/`
  - `git commit -m "feat(schema): add zod schemas for anniversary and greeting-lite templates"`

---

### Task 4: Ekstraksi Komponen & Primitif Bersama (`impeccable extract`) + `SceneRunner` Dual Mode

**Files:**
- Create: `components/gift/UnlockScene.tsx`
- Modify: `templates/birthday-story/scenes/UnlockScene.tsx` (re-export dari `@/components/gift/UnlockScene`)
- Create: `components/gift/GiftPrimitives.tsx`
- Modify: `components/gift/SceneRunner.tsx`
- Modify: `templates/birthday-story/scenes/FinaleScene.tsx` (pakai `GiftBrandFooter` bila bersih)
- Modify: `app/g/page.tsx` & `app/demo/[templateId]/DemoPlayerClient.tsx` (impor `UnlockScene` dari `@/components/gift/UnlockScene`)

**Interfaces:**
- Produces in `components/gift/UnlockScene.tsx`: `UnlockScene`, `UnlockSceneProps`, `UnlockSubmitResult`.
- Produces in `components/gift/GiftPrimitives.tsx`:
  - `GiftPrimaryButton`, `GiftSecondaryButton` (`min-h-[48px]`, `rounded-xl`, focus ring `--primary`, kontras WCAG AA di 5 preset)
  - `GiftPaperCard` (`rounded-2xl border border-[var(--border)] bg-[var(--surface)]`, tonal layering tanpa nested-card slop)
  - `GiftMediaFrame` (`aspect-[4/3] rounded-xl object-cover`, fallback ramah saat `onError`, `alt` wajib)
  - `GiftBrandFooter` (tombol opsional `"Putar ulang cerita"` + credit `"Dibuat dengan Temu Waktu"`)
- Produces in `components/gift/SceneRunner.tsx`:
  - Mendukung `template.presentation === "scroll"` dengan merender `template.scrollComponent` (meneruskan `content`, `theme`, `photoUrls`, `onFirstSceneStart`, `onRestart`), sambil mempertahankan mode `"steps"` 100% utuh untuk `birthday-story` & `greeting-lite`.

- [ ] **Step 1: Ekstrak `UnlockScene` dan buat `GiftPrimitives.tsx` sesuai `DESIGN.md` & 5 preset `lib/themes.ts`**
  - Pastikan tidak ada satu pun warna hex yang di-hardcode di `GiftPrimitives.tsx`; seluruh warna menggunakan token CSS `--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--on-primary`, `--accent`, `--border` dan `theme.preset.isDark` untuk elevasi tonal.

- [ ] **Step 2: Perbarui `SceneRunner.tsx` untuk mendukung `presentation: "scroll"`**
  - Bila `template.presentation === "scroll"` dan `template.scrollComponent` tersedia, panggil `onFirstSceneStart` sekali saat mount (di dalam `useEffect`), lalu render `<ScrollExperience content={content} theme={theme} photoUrls={photoUrls} onFirstSceneStart={onFirstSceneStart} onRestart={handleScrollRestart} />`.

- [ ] **Step 3: Verifikasi lint, typecheck, & tes lalu Commit**
  - Run: `npm run lint && npx tsc --noEmit && npm run test` di `$HOME/.cache/temu_gift-exec`.
  - Expected: 0 error, 0 warning, semua tes PASS.
  - `git add components/gift templates/birthday-story/scenes app/g/page.tsx app/demo`
  - `git commit -m "refactor(ui): extract shared UnlockScene, GiftPrimitives, and scroll presentation in SceneRunner"`

---

### Task 5: Template `anniversary` — GSAP Dinamis, 8/9 Bagian Scene UI, `demoContent` Fiktif, & `formSteps`

**Files:**
- Modify: `package.json` & `package-lock.json` (tambah `gsap`)
- Create: `templates/anniversary/scroll-motion.ts`
- Create: `templates/anniversary/scenes/LoadingHookStage.tsx`
- Create: `templates/anniversary/scenes/HeroSection.tsx`
- Create: `templates/anniversary/scenes/TimelineSection.tsx`
- Create: `templates/anniversary/scenes/GallerySection.tsx`
- Create: `templates/anniversary/scenes/LetterSection.tsx`
- Create: `templates/anniversary/scenes/InteractiveSection.tsx`
- Create: `templates/anniversary/scenes/ClosingSection.tsx`
- Create: `templates/anniversary/scenes/AnniversaryScrollExperience.tsx`
- Create: `templates/anniversary/demo.ts`
- Create: `templates/anniversary/index.ts`

**Interfaces:**
- Produces in `templates/anniversary/scroll-motion.ts`:
  - `initAnniversaryScrollMotion(container: HTMLElement, motion: MotionStyle, shouldReduceMotion: boolean): () => void`
    - Jika `shouldReduceMotion` atau `typeof window === "undefined"`, langsung kembalikan noop `() => {}` tanpa mengimpor `gsap`.
    - Jika tidak, lakukan `const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")])`, daftarkan `gsap.registerPlugin(ScrollTrigger)`, buat `gsap.context(...)` yang menganimasikan elemen `[data-anniv-reveal]` dan `[data-anniv-timeline-item]` sesuai tempo `motion` (`calm`/`playful`/`cinematic`), dan bersihkan total via `ctx.revert()` pada cleanup (menangani pula pembatalan jika unmount terjadi sebelum promise `import()` selesai!).
- Produces in `templates/anniversary/index.ts`:
  - `anniversaryTemplate: TemplateDefinition<AnniversaryContent>` (`id: "anniversary"`, `maxPhotos: 12`, `presentation: "scroll"`, `scrollComponent: AnniversaryScrollExperience`, `defaultTheme: { presetId: "rose", motion: "calm" }`, `scenes` 9 definisi urut tetap: `loading`, `hook`, `hero`, `timeline`, `gallery`, `letter`, `interactive`, `preClosing`, `closing`, `formSteps` 7 langkah dengan `privasi-kirim` ber-`adminEditable: false`, `createEmptyContent`, `demoContent`, `demoPhotoUrls`, `demoMusicTrack`).

- [ ] **Step 1: Pasang `gsap` dari npm**
  - Pasang `gsap` di `$HOME/.cache/temu_gift-exec` lalu salin `package.json` & `package-lock.json` yang diperbarui ke `/sdcard/temu_gift/` (pastikan `@next/swc-wasm-nodejs` tetap `--no-save` dan tidak masuk `package.json`).

- [ ] **Step 2: Buat `templates/anniversary/scroll-motion.ts` (dynamic import GSAP klien-only + cleanup + `prefers-reduced-motion`)**
  - Pastikan TIDAK ada top-level `import ... from "gsap"` di file mana pun di seluruh repo — hanya `import("gsap")` dan `import("gsap/ScrollTrigger")` dinamis di dalam fungsi klien `initAnniversaryScrollMotion`.
  - Gunakan `gsap.fromTo` / `gsap.from` secukupnya (`opacity` & `y` halus, `once: true`, `ScrollTrigger.refresh()` setelah setup) dengan durasi & easing yang mengikuti `MotionStyle`:
    - `calm`: `duration: 0.75`, `ease: "power2.out"`, `y: 18`
    - `playful`: `duration: 0.55`, `ease: "back.out(1.25)"`, `y: 22`
    - `cinematic`: `duration: 1.0`, `ease: "power3.out"`, `y: 26`

- [ ] **Step 3: Bangun 7 sub-komponen scene + `AnniversaryScrollExperience.tsx`**
  - `LoadingHookStage.tsx`:
    - Fase `loading`: menampilkan `scenes.loading.text` dengan indikator halus (~900ms, atau 0ms bila `shouldReduceMotion`) + tombol `"Lanjut"` bila penerima ingin langsung masuk.
    - Fase `hook`: sapaan `scenes.hook.nickname || recipient.nickname || recipient.name`, kalimat `scenes.hook.text`, tombol CTA besar `min-h-[48px]` `"Mulai Cerita"` (menjadi interaksi ketukan pertama yang natural sebelum masuk ke cerita scroll).
  - `HeroSection.tsx`: judul `font-serif` display, subjudul, dan tombol `scenes.hero.cta` yang scroll halus ke `#anniversary-timeline` (`behavior: shouldReduceMotion ? "auto" : "smooth"`).
  - `TimelineSection.tsx`: garis linimasa vertikal tonal (`border-[var(--border)]` & penanda `--primary`), menampilkan 3–8 item (`date`, `title`, `text`, dan `GiftMediaFrame` untuk `photos[photoIndex]` bila valid).
  - `GallerySection.tsx`: tampil bila `scenes.gallery.enabled && photos.length > 0`; grid 1–2 kolom responsif (`aspect-[4/3]`), caption tampil bila `captionsFromPhotos: true` (atribut `alt` selalu deskriptif), klik foto membuka pratinjau lightbox aksesibel (`Escape` & tombol tutup `44×44px`).
  - `LetterSection.tsx`: tampil bila `scenes.letter.enabled && scenes.letter.text.trim().length > 0`; satu `GiftPaperCard` (`max-w-[65ch]`) dengan efek ketik bertahap yang dimulai saat masuk viewport (`IntersectionObserver`) dan tombol `"Tampilkan seluruh surat"` (langsung tampil utuh bila `shouldReduceMotion`).
  - `InteractiveSection.tsx`: tampil bila `scenes.interactive.enabled`; mencakup `interactive` dan `preClosing` (ikut `interactive`):
    - Arena terkendali berbatas aman di layar HP (`relative min-h-[168px]` di dalam `GiftPaperCard`).
    - Tombol **Ya** (`yesLabel`): tombol utama `min-h-[48px]` di posisi stabil yang selalu mudah dijangkau ibu jari dan fokus keyboard.
    - Tombol **Tidak** (`noLabel`): tombol sekunder `min-h-[48px]` dengan 5 slot koordinat aman di dalam arena (tanpa pernah tumpang tindih dengan tombol Ya atau keluar viewport):
      - Bekerja penuh pada **mobile touch (`onClick`)**, **keyboard (`Enter`/`Space` via `onClick`)**, dan **mouse desktop (`onPointerEnter` khusus `e.pointerType === "mouse"`)**.
      - Tiap percobaan menggeser tombol (atau tetap di tempat bila `shouldReduceMotion`) dan menampilkan pesan menggoda ramah di `aria-live="polite"`; setelah 5 kali, tombol tetap dapat diklik secara aman tanpa menjebak fokus keyboard sambil mengajak mencoba tombol Ya.
    - Saat **Ya** dipilih: membuka blok **`preClosing`** tepat di bawahnya dengan `scenes.interactive.afterYes`, efek konfeti ringan (hanya bila `!shouldReduceMotion`), dan scroll lembut ke blok respons.
  - `ClosingSection.tsx`: `headline`, `date` (opsional), `message` (opsional), efek selebrasi konfeti ringan sekali saat masuk viewport (`IntersectionObserver`, hanya bila `!shouldReduceMotion`), dan `GiftBrandFooter` dengan tombol `"Putar ulang cerita"`.
  - `AnniversaryScrollExperience.tsx`: menyatukan fase `loading` -> `hook` -> cerita scroll (`hero` -> `timeline` -> `gallery?` -> `letter?` -> `interactive+preClosing?` -> `closing`), header progress bar baca tipis (`role="progressbar"`, 0..100% mengikuti scroll), memanggil `initAnniversaryScrollMotion` saat masuk tahap cerita scroll dan membersihkannya di unmount/restart.

- [ ] **Step 4: Buat `templates/anniversary/demo.ts` (100% FIKTIF) dan `templates/anniversary/index.ts`**
  - Konten demo 100% fiktif: penerima **"Rani"** (`nickname: "Ran"`), pengirim **"Dito"**, 4 momen linimasa fiktif merujuk 4 ilustrasi SVG orisinal `/demo/anniversary-{coffee,rain,hill,lantern}.svg`, musik library merujuk `tw-hangat-senja` (`/music/hangat-senja.mp3`) disertai `demoMusicTrack` agar bisa dicoba langsung di `/demo/anniversary` setelah klik tombol `"Putar Musik"`.
  - Definisikan `ANNIVERSARY_FORM_STEPS` (7 langkah ringkas & jelas dalam Bahasa Indonesia):
    1. `identitas` (nama penerima, panggilan, nama pengirim)
    2. `pembuka-hero` (`scenes.loading.text`, `scenes.hook.text`, `scenes.hook.nickname`, `scenes.hero.title`, `scenes.hero.subtitle`, `scenes.hero.cta`)
    3. `linimasa` (`timeline_editor`: 3–8 momen + pemilih foto opsional)
    4. `galeri-foto` (`photo_gallery` maks 12 + `gallery_toggle`)
    5. `surat-interaktif` (`letter_text_editor` + `interactive_editor`)
    6. `penutup-gaya` (`scenes.closing.headline`, `scenes.closing.date`, `scenes.closing.message`, `theme_picker`, `music_picker`)
    7. `privasi-kirim` (`adminEditable: false`: `password_pair`, `custom_slug`, `buyer_contact`, `terms_acceptance`)
  - Implementasikan `createEmptyAnniversaryContent()` yang mengembalikan objek segar dengan 3 item linimasa kosong awal agar pembeli langsung melihat batas minimal 3 momen dan lulus `validateAnniversaryDraftContent`.

- [ ] **Step 5: Verifikasi lint & typecheck lalu Commit**
  - Run: `npm run lint && npx tsc --noEmit` di `$HOME/.cache/temu_gift-exec`.
  - `git add package.json package-lock.json templates/anniversary`
  - `git commit -m "feat(template): add anniversary scroll template with dynamic GSAP and touch-friendly interactive scene"`

---

### Task 6: Template `greeting-lite` — Scene Ringan & Bersih (`impeccable distill`), `occasion`, `demoContent` Fiktif, & `formSteps`

**Files:**
- Create: `templates/greeting-lite/scenes/CoverScene.tsx`
- Create: `templates/greeting-lite/scenes/MessageScene.tsx`
- Create: `templates/greeting-lite/scenes/PhotosScene.tsx`
- Create: `templates/greeting-lite/scenes/ClosingScene.tsx`
- Create: `templates/greeting-lite/demo.ts`
- Create: `templates/greeting-lite/index.ts`

**Interfaces:**
- Produces in `templates/greeting-lite/index.ts`:
  - `greetingLiteTemplate: TemplateDefinition<GreetingLiteContent>` (`id: "greeting-lite"`, `maxPhotos: 4`, `presentation: "steps"`, `defaultTheme: { presetId: "sage", motion: "calm" }`, `scenes` 4 definisi urut tetap: `cover`, `message`, `photos` opsional, `closing`, `formSteps` 5 langkah ringkas dengan `privasi-kirim` ber-`adminEditable: false`, `createEmptyContent`, `demoContent`, `demoPhotoUrls`).

- [ ] **Step 1: Bangun 4 scene ringan `greeting-lite` tanpa GSAP dan tanpa dekorasi berlebihan**
  - `CoverScene.tsx`:
    - Ikon `lucide-react` sesuai `occasion` (`Cake` untuk `ulang_tahun`, `Heart` untuk `anniversary`, `Sparkles` untuk `terima_kasih`, `Award` untuk `selamat`, `Feather` untuk `maaf`, `Sun` untuk `semangat`, `MailOpen` untuk `custom`).
    - Badge momen singkat, sapaan `"Untuk {recipient}"`, judul `scenes.cover.title || getGreetingOccasionMeta(occasion).defaultTitle`, dan tombol `"Buka Pesan"`.
  - `MessageScene.tsx`:
    - Satu `GiftPaperCard` (`max-w-[65ch]`) merender `scenes.message.text` (mendukung jeda paragraf `\n\n` sebagai `<p>` bersih tanpa `dangerouslySetInnerHTML`) dengan efek ketik halus bertahap yang menghormati `theme.motion` dan langsung penuh saat `shouldReduceMotion` (plus tombol `"Tampilkan semua"` untuk pembaca cepat).
  - `PhotosScene.tsx`:
    - Tampil hanya jika `scenes.photos.enabled && content.photos.length > 0`.
    - Jika 1 foto: tampilkan 1 `GiftMediaFrame` besar di tengah dengan caption.
    - Jika 2–4 foto: grid responsif bersih (1 kolom di HP sangat kecil, 2 kolom `sm:grid-cols-2`, maks 4 foto) dengan caption singkat di bawah tiap foto.
  - `ClosingScene.tsx`:
    - Mengecek `getGreetingOccasionMeta(content.scenes.occasion).allowConfetti`:
      - Jika `allowConfetti === true` DAN `!shouldReduceMotion`: jalankan konfeti ringan memakai warna `--primary` & `--accent`.
      - Jika `occasion === "maaf"` (atau `allowConfetti === false`): **0 konfeti**, hanya transisi fade tenang.
    - Tampilkan `scenes.closing.text` (bila ada), tanda tangan `font-script` (`scenes.closing.signature || "Dari " + content.sender.name`), dan `GiftBrandFooter` (`onRestart` + `"Dibuat dengan Temu Waktu"`).

- [ ] **Step 2: Buat `templates/greeting-lite/demo.ts` (100% FIKTIF) dan `templates/greeting-lite/index.ts`**
  - Konten demo 100% fiktif: penerima **"Nadia"**, pengirim **"Fajar"**, `occasion: "terima_kasih"`, 2 foto ilustrasi SVG orisinal `/demo/greeting-tea.svg` dan `/demo/greeting-bouquet.svg`, `music: { mode: "library", trackId: "tw-langkah-manis" }` disertai `demoMusicTrack` (`/music/langkah-manis.mp3`).
  - Definisikan `GREETING_LITE_FORM_STEPS` (5 langkah ringkas):
    1. `identitas` (penerima, panggilan, pengirim)
    2. `ucapan` (`occasion_picker`, `scenes.cover.title`, `scenes.message.text`, `scenes.closing.text`, `scenes.closing.signature`)
    3. `foto` (`photos_toggle`, `photo_gallery` maks **4 foto**)
    4. `gaya-musik` (`theme_picker`, `music_picker`)
    5. `privasi-kirim` (`adminEditable: false`: `password_pair`, `custom_slug`, `buyer_contact`, `terms_acceptance`)
  - Implementasikan `createEmptyGreetingLiteContent()` yang lulus `validateGreetingLiteDraftContent`.

- [ ] **Step 3: Verifikasi lint & typecheck lalu Commit**
  - Run: `npm run lint && npx tsc --noEmit` di `$HOME/.cache/temu_gift-exec`.
  - `git add templates/greeting-lite`
  - `git commit -m "feat(template): add lightweight greeting-lite template with occasion-aware effects and 4-photo cap"`

---

### Task 7: Registrasi 3 Template, Form Multi-Template (`DynamicForm`), & Penyempurnaan `MusicPicker`/`MusicPlayer` (TDD)

**Files:**
- Modify: `templates/index.ts`
- Create: `lib/template-form-adapter.ts`
- Create: `components/order/TemplateFieldEditors.tsx`
- Modify: `components/order/PhotoUploader.tsx`
- Modify: `components/order/DynamicForm.tsx`
- Modify: `components/order/MusicPicker.tsx`
- Modify: `components/gift/MusicPlayer.tsx`
- Modify: `app/demo/[templateId]/DemoPlayerClient.tsx`
- Modify: `app/pesan/[templateId]/OrderWizardClient.tsx`
- Modify: `app/kelola/page.tsx`
- Modify: `app/preview/page.tsx`
- Modify: `app/page.tsx` (daftar tautan minimalis 3 template ke `/demo/[id]` & `/pesan/[id]`, bukan landing penuh Fase 5)
- Test: `tests/template-form-adapter.test.ts`, `tests/template-registry.test.ts`

**Interfaces:**
- Produces in `templates/index.ts`:
  - `TEMPLATE_REGISTRY`: `{ "birthday-story": birthdayStoryTemplate, anniversary: anniversaryTemplate, "greeting-lite": greetingLiteTemplate }`
  - `type AnyGiftContent = BirthdayStoryContent | AnniversaryContent | GreetingLiteContent`
  - `type RegisteredTemplate = TemplateDefinition<BirthdayStoryContent> | TemplateDefinition<AnniversaryContent> | TemplateDefinition<GreetingLiteContent>`
- Produces in `lib/template-form-adapter.ts`:
  - `normalizeTemplateInitialContent(template: RegisteredTemplate, raw: unknown, initialPhotos: OrderPhotoItem[], orderStatus: OrderStatus): AnyGiftContent`
  - `prepareTemplateContentForPayload(content: AnyGiftContent): AnyGiftContent`
  - `syncContentAfterPhotoChange(content: AnyGiftContent, nextPhotos: OrderPhotoItem[], deletedIndex?: number): AnyGiftContent` (menjaga `polaroidPhotoIndex` di `birthday-story` DAN menggeser/mengosongkan `timeline.items[].photoIndex` di `anniversary`!)
  - `getTemplateTextField(content: AnyGiftContent, fieldName: string): string`
  - `setTemplateTextField(content: AnyGiftContent, fieldName: string, nextValue: string): AnyGiftContent`
  - `mapTemplateZodPathToStepId(templateId: TemplateId, path: PropertyKey[]): string`
  - `validateTemplateContentStep(content: AnyGiftContent, stepId: string): Array<{ stepId: string; message: string }>`

- [ ] **Step 1: Tulis tes merah di `tests/template-form-adapter.test.ts` dan perbarui `tests/template-registry.test.ts`**
  - Di `tests/template-form-adapter.test.ts`:
    - Uji `normalizeTemplateInitialContent` & `prepareTemplateContentForPayload` untuk ketiga template (termasuk menonaktifkan `letter`/`interactive` di `anniversary` dan membatasi `photos` ke `4` di `greeting-lite`).
    - Uji `syncContentAfterPhotoChange` saat foto dihapus pada `anniversary` (foto indeks 1 dihapus -> `photoIndex` `[0, 1, 2, null]` menjadi `[0, null, 1, null]`).
    - Uji `getTemplateTextField` / `setTemplateTextField` untuk semua field `text`/`textarea` pada ketiga template.
    - Uji `mapTemplateZodPathToStepId` dan `validateTemplateContentStep` untuk setiap step `anniversary` dan `greeting-lite`.
  - Di `tests/template-registry.test.ts`:
    - Perbarui agar memverifikasi ketiga template terdaftar (`["birthday-story", "anniversary", "greeting-lite"]`), `maxPhotos` (`12`, `12`, `4`), urutan `scenes`, `isEnabled` per scene, `formSteps` unik & valid (dengan `privasi-kirim.adminEditable === false`), `createEmptyContent` segar & lulus `validateDraftContent` Apps Script, serta `demoContent` masing-masing lulus `contentSchema` frontend DAN `validateGiftContent` Apps Script!

- [ ] **Step 2: Jalankan tes frontend dan pastikan tes baru GAGAL (merah)**
  - Run: `npm run test` di `$HOME/.cache/temu_gift-exec`.
  - Expected: FAIL karena `templates/index.ts` baru punya 1 template dan `lib/template-form-adapter.ts` belum dibuat.

- [ ] **Step 3: Implementasikan `templates/index.ts`, `lib/template-form-adapter.ts`, dan `components/order/TemplateFieldEditors.tsx`**
  - Daftarkan 3 template di `templates/index.ts`.
  - Implementasikan seluruh fungsi murni di `lib/template-form-adapter.ts`.
  - Bangun editor field aksesibel di `components/order/TemplateFieldEditors.tsx`:
    - `TimelineEditor`: tambah/hapus 3–8 momen, input tanggal/judul/cerita + pemilih foto opsional (dari foto terunggah, menampilkan thumbnail kecil atau `"Tanpa foto"`).
    - `GalleryToggleField`: sakelar tampilkan galeri + sakelar tampilkan keterangan foto.
    - `LetterTextEditor`: sakelar surat + textarea dengan penghitung karakter `/1500`.
    - `InteractiveEditor`: sakelar pertanyaan interaktif + input `question`, `yesLabel`, `noLabel`, `afterYes` + penjelasan bahwa `preClosing` otomatis tampil setelah penerima memilih jawaban positif.
    - `OccasionPickerField`: 7 kartu pilihan `occasion` (`ulang_tahun`..`custom`) dengan keterangan suasana & catatan jujur (mis. `"Maaf — tenang, tanpa konfeti"`).
    - `PhotosToggleField`: sakelar tampilkan galeri foto (maks 4 foto).

- [ ] **Step 4: Perbarui `PhotoUploader.tsx`, `DynamicForm.tsx`, `MusicPicker.tsx`, `MusicPlayer.tsx`, dan halaman rute (`demo`, `pesan`, `kelola`, `preview`, `g`, `page.tsx`)**
  - `PhotoUploader.tsx`: tambah prop `enablePolaroidSelection?: boolean` (default `true`); sembunyikan tombol `"Jadikan Foto Polaroid"` saat `false`; pastikan `onPhotosChange` juga mengoper `deletedIndex?: number` agar `DynamicForm` bisa menyinkronkan `timeline.items[].photoIndex` secara akurat!
  - `DynamicForm.tsx`:
    - Terima `template: RegisteredTemplate` dan `initialContent: AnyGiftContent`.
    - Gunakan `lib/template-form-adapter.ts` dan `createOrderSubmitSchema(template.contentSchema)`.
    - Render seluruh field baru dari `TemplateFieldEditors.tsx`.
    - Pastikan `PhotoUploader` memakai `maxPhotos={template.maxPhotos}` (`4` untuk `greeting-lite`, `12` untuk lainnya) dan `enablePolaroidSelection={template.id === "birthday-story"}`.
    - Pastikan mode admin `?a=` berjalan mulus untuk ketiga template tanpa menyentuh `privasi-kirim`.
  - `MusicPicker.tsx` & `MusicPlayer.tsx`:
    - Pastikan `MusicPicker` menampilkan judul, artis, mood badge, durasi (`m:ss`), tombol pratinjau Putar/Hentikan yang mereset `currentTime = 0` saat ganti lagu, dan indikator `"Sedang diputar"` yang jelas.
    - Pastikan `MusicPlayer` tetap mematuhi aturan interaksi klik pengguna pertama & `preload="none"`, serta `EmbedMusicPlayer` hanya me-mount `<iframe>` pasca klik.
  - `DemoPlayerClient.tsx`:
    - Gunakan `template.defaultTheme` sebagai state awal preset & motion (tetap bisa ganti ke seluruh 5 preset & 3 gaya gerak secara live).
    - Oper `musicTrack={template.demoMusicTrack ?? null}` ke `MusicPlayer` agar audio lokal orisinal di `/public/music/` dapat diuji langsung di `/demo/anniversary` dan `/demo/greeting-lite`.
  - `OrderWizardClient.tsx` & `app/kelola/page.tsx`: perbarui tipe `BirthdayStoryContent` -> `AnyGiftContent` dan fallback `template.defaultTheme`.
  - `app/preview/page.tsx`: perbarui pesan fallback validasi draf agar netral untuk semua template.
  - `app/page.tsx`: ganti tombol tunggal `birthday-story` menjadi daftar ringkas 3 template dari `getAvailableTemplates()` (masing-masing link ke `/demo/[id]` dan `/pesan/[id]`) tanpa menambah fitur landing penuh Fase 5.

- [ ] **Step 5: Verifikasi tes, lint, & typecheck HIJAU lalu Commit**
  - Run: `npm run lint && npx tsc --noEmit && npm run test` di `$HOME/.cache/temu_gift-exec`.
  - Expected: 0 error, 0 warning, seluruh tes PASS.
  - `git add templates lib components app tests`
  - `git commit -m "feat(ui): register all 3 templates, generalize DynamicForm, and polish MusicPicker/MusicPlayer"`

---

### Task 8: Kualitas UI `impeccable` (`layout`, `typeset`, `animate`, `distill`, `critique` → `polish`) & Pembaruan `DESIGN.md`

**Files:**
- Modify (sesuai temuan audit): komponen scene di `templates/{birthday-story,anniversary,greeting-lite}/scenes/`, `components/gift/`, `components/order/`
- Modify: `DESIGN.md`

- [ ] **Step 1: Baca referensi skill `impeccable` dan jalankan tinjauan terarah**
  - Baca `/data/user/0/com.agy/files/.agents/skills/impeccable/SKILL.md` dan referensi yang relevan untuk sub-perintah:
    1. `layout` + `typeset`: samakan ritme spasi, hirarki huruf, lebar baca (`max-w-[65ch]`), dan pemakaian 5 preset tema di 3 template (`birthday-story`, `anniversary`, `greeting-lite`).
    2. `animate`: audit animasi scroll GSAP & Framer Motion di `anniversary` (tempo sesuai `calm`/`playful`/`cinematic`, tidak berlebihan, 100% tenang pada `prefers-reduced-motion`).
    3. `distill`: pastikan `greeting-lite` tetap ringan, bersih, dan hemat elemen visual.
    4. `critique` → `polish`: periksa kontras di kelima preset (khususnya gelap `midnight-gold`), fokus keyboard, target sentuh `>= 44×44px`, arena tombol "tidak" pada layar 360px, serta ruang aman bawah terhadap `MusicPlayer`/`ReportDialog`/toolbar demo.

- [ ] **Step 2: Terapkan perbaikan hasil `critique` → `polish` dan perbarui `DESIGN.md`**
  - Perbarui `DESIGN.md` untuk membekukan primitif bersama (`GiftPrimitives`), pola scroll + arena interaktif `anniversary`, pola ringkas `greeting-lite`, dan pratinjau `MusicPicker`, **tetap merujuk penuh pada 5 preset resmi `docs/TEMPLATES.md` §4 tanpa menggantinya**.

- [ ] **Step 3: Verifikasi lint, typecheck, & tes lalu Commit**
  - Run: `npm run lint && npx tsc --noEmit && npm run test` di `$HOME/.cache/temu_gift-exec`.
  - `git add DESIGN.md templates components app`
  - `git commit -m "polish(ui): harmonize 3 templates with DESIGN.md presets and impeccable audit"`

---

### Task 9: Verifikasi Penuh, Bukti Isolasi Chunk GSAP, Code Review, `DECISIONS.md`, & Handoff Fase 4

**Files:**
- Modify: `docs/DECISIONS.md`
- Create: `docs/handoff/fase-4.md`

- [ ] **Step 1: Jalankan seluruh gerbang verifikasi (`verification-before-completion`) dan simpan buktinya**
  - Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):
    - `npm run test`
    - `npm run typecheck`
    - `npm run build`
  - Frontend (`$HOME/.cache/temu_gift-exec`):
    - `npm run lint`
    - `npx tsc --noEmit`
    - `npm run test`
    - `NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack`
  - Verifikasi rute statis di `out/`:
    - Pastikan ada: `out/demo/birthday-story.html`, `out/demo/anniversary.html`, `out/demo/greeting-lite.html`, `out/pesan/birthday-story.html`, `out/pesan/anniversary.html`, `out/pesan/greeting-lite.html`, `out/pesan/sukses.html`, `out/g.html`, `out/preview.html`, `out/kelola.html`, `out/lacak.html`, `out/music/hangat-senja.mp3`, `out/music/langkah-manis.mp3`.
  - **Bukti isolasi chunk GSAP:**
    - Inspeksi chunk `out/_next/static/chunks/` dengan `grep -rn "ScrollTrigger\|gsap"` dan bandingkan daftar `<script src="/_next/static/chunks/...">` di `out/demo/birthday-story.html` dan `out/demo/greeting-lite.html`: buktikan bahwa chunk `gsap` adalah async chunk terpisah yang **TIDAK** dimuat oleh `out/demo/birthday-story.html` maupun `out/demo/greeting-lite.html` dan tidak ada static import `gsap` di kode sumber.
  - **Bukti sanitasi & keamanan:**
    - `grep` memastikan `0` URL font/script CDN (`fonts.googleapis.com`, `fonts.gstatic.com`, `cdnjs.cloudflare.com`, `unpkg.com`, `cdn.jsdelivr.net` di kode aplikasi & `out/`), `0` `dangerouslySetInnerHTML`, `0` `ADMIN_SECRET`/`HMAC_SECRET` di `out/`, dan `0` data pribadi nyata.

- [ ] **Step 2: Jalankan `requesting-code-review` & tangani temuan dengan `receiving-code-review`**
  - Tinjau seluruh diff `master..HEAD` untuk kebenaran skema, keamanan, aksesibilitas, isolasi GSAP, dan kepatuhan lingkup Fase 4. Perbaiki temuan yang terverifikasi secara teknis lalu jalankan ulang gerbang verifikasi.

- [ ] **Step 3: Catat keputusan teknis Fase 4 di `docs/DECISIONS.md` dan tulis `docs/handoff/fase-4.md`**
  - Perbarui `docs/DECISIONS.md` dengan keputusan teknis Fase 4 (strategi dynamic import GSAP, desain tombol "tidak" ramah layar sentuh & keyboard, sintesis audio CC0 lokal + `seedDefaultMusicTracks`, adapter form multi-template, dan hasil verifikasi build & chunk GSAP).
  - Baca `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md` dan tulis `docs/handoff/fase-4.md` (dengan langkah berikutnya menuju **Fase 5 — Rilis**).
  - Commit dokumentasi.

- [ ] **Step 4: Jalankan `finishing-a-development-branch` (tawarkan opsi saja)**
  - Sajikan opsi penyelesaian branch kepada pengguna tanpa melakukan `git merge` atau `git push` sendiri.
  - Sajikan laporan lengkap sesuai kerangka `docs/SKILLS_WORKFLOW.md` §4.3: (a) selesai, (b) diuji + hasil, (c) belum bisa diuji, (d) keputusan baru -> `DECISIONS.md`, (e) penyimpangan dari dokumen, (f) konflik antara skill dan dokumen.

---

## Re-plan if:
- Saat `next build --webpack`, chunk awal `/demo/birthday-story` atau `/demo/greeting-lite` masih ikut menarik `gsap` atau `ScrollTrigger` meskipun memakai `import("gsap")` dinamis (perlu pemisahan dynamic import di tingkat komponen template).
- `gsap` tidak kompatibel dengan React 19 / Next.js 16 static export di lingkungan build ini (fallback resmi sesuai `docs/TEMPLATES.md` §2: ganti ke Framer Motion + `IntersectionObserver` dan catat di `docs/DECISIONS.md`).
- Terdapat perubahan yang tidak terduga pada kontrak API `GiftApi` atau alur pembayaran/`/lacak`/menu admin Google Sheet di luar kebutuhan dukungan template baru & daftar lagu.
