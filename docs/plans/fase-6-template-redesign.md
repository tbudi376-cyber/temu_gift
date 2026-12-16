# Rencana Implementasi Fase 6 — Redesign 3 Template (Arah A: Tactile & Nuansa Berbeda)

**Spesifikasi Acuan:** [docs/TEMPLATE_REDESIGN_SPEC.md](../TEMPLATE_REDESIGN_SPEC.md)  
**Basis Branch:** `master` (`86d04a8` atau terbaru bersih) -> buat branch kerja `fase-6-template-redesign`  
**Prinsip Kunci:** Rombak total visual, atmosfer, dan interaksi `birthday-story`, `anniversary`, dan `greeting-lite` **tanpa** mengubah skema `gift.json` maupun backend `apps-script/` (`@11`), **0** CDN, **0** paket npm baru, **0** data pribadi.

---

## Pemetaan Skill yang Digunakan (`docs/SKILLS_WORKFLOW.md`)

- **Proses & Eksekusi:** `subagent-driven-development` (disarankan) atau `executing-plans`, `test-driven-development` (khusus logika murni baru seperti `lib/sfx.ts` & kalkulasi scratch/stempel), `verification-before-completion`, `requesting-code-review`, `finishing-a-development-branch` (opsi saja, tanpa merge/push otomatis), `handoff` -> `docs/handoff/fase-6.md`.
- **Kualitas UI (`impeccable`):** `layout`, `typeset`, `animate`, `critique`, `audit`, `polish` lintas 3 template × 5 preset tema (`DESIGN.md` tetap merujuk 5 preset `docs/TEMPLATES.md §4`).
- **Tidak dipakai:** Paket `antislop` dan `tdd` mattpocock (menghindari duplikasi peran).

---

## Daftar Tugas (Task 0 – Task 7)

### Task 0 — Persiapan Branch, Baseline, & Font `Fredoka` (`next/font/google`)
- Buat branch `fase-6-template-redesign` dari `master` bersih.
- Jalankan baseline Vitest frontend (`17 file / 156 tes`) dan Apps Script (`19 file / 347 tes`) via cache eksekusi `$HOME/.cache/temu_gift-exec`.
- Tambahkan font `Fredoka` (`weight: ["500", "600", "700"]`, `variable: "--font-playful"`, `subsets: ["latin"]`, `display: "swap"`) lewat `next/font/google` di `app/layout.tsx` dan daftarkan variabel `--font-playful` di `app/globals.css` (verifikasi 0 permintaan CDN Google Fonts).
- Tambahkan utility CSS tekstur ringan di `app/globals.css` (`gift-paper-dots`, `gift-letter-lines`, keyframes `gift-twinkle`, `gift-firefly`, `gift-lantern-rise`, `gift-shake`, `gift-stamp-pop`, seluruhnya dibungkus proteksi `@media (prefers-reduced-motion: reduce)`).
- **Commit:** `feat(design): add Fredoka next/font and tactile surface/atmosphere CSS utilities`.

### Task 1 — Web Audio Micro-SFX Engine & Primitif Taktil Bersama (TDD untuk Logika Murni)
- **TDD (`tests/sfx.test.ts` -> `lib/sfx.ts`):**
  - Tulis tes merah -> implementasi minimal -> hijau untuk `lib/sfx.ts`: preferensi mute `localStorage` (`getSfxEnabled`, `setSfxEnabled`), guard SSR (`window === undefined`), guard `AudioContext` tidak tersedia, dan pemanggilan `playSfx("tap" | "stamp" | "error" | "envelopeOpen" | "celebrate")` + `triggerHaptic()` yang selalu *fail-safe* tanpa melempar error.
- **Komponen Bersama (`components/gift/`):**
  - `components/gift/SoundTogglePill.tsx`: tombol toggle mute/unmute SFX (`min-h-[44px]`, `aria-pressed`), diposisikan rapi berdampingan dengan `MusicPlayer` (atau slot dock atas/bawah yang tidak menumpuk di `360px`).
  - `components/gift/WaxSealEnvelope.tsx`: amplop 3D lipat dengan 3 varian (`playful`, `romantic`, `stationery`), segel klik/keyboard, bypass animasi saat `prefers-reduced-motion`, tanpa `dangerouslySetInnerHTML`.
  - `components/gift/ScratchPolaroid.tsx`: polaroid miring + mode `scratchable` berbasis `<canvas>` 2D (`pointerdown`/`pointermove`) + tombol aksesibel `"Buka foto langsung"` + auto-terbuka saat `prefers-reduced-motion`.
  - `components/gift/NightAtmosphereLayer.tsx`: transisi langit malam + bintang + kunang-kunang + lentera SVG (`pointer-events: none`, menghormati `prefers-reduced-motion`).
  - `components/gift/KeepsakeCard.tsx`: kartu kenangan penutup dengan 3 varian (`ticket`, `boarding-pass`, `postmark`) siap di-screenshot di HP.
- **Pembaruan `components/gift/UnlockScene.tsx`:** Tingkatkan presentasi kartu amplop terkunci + reaksi goyang & SFX `error`/`envelopeOpen` tanpa mengubah logika autentikasi atau membocorkan konten.
- **Verifikasi:** `npm run lint`, `npx tsc --noEmit`, `npm run test`.
- **Commit:** `feat(gift): add Web Audio SFX engine and shared tactile gift primitives`.

### Task 2 — Rombak `birthday-story` (*Playful Tactile Storybook & Celebration*)
- Perbarui `templates/birthday-story/scenes/`:
  - `IntroScene.tsx`: kertas bertitik + **`WaxSealEnvelope` (`variant="playful"`)** -> baris intro ceria dengan font `--font-playful`, tombol stiker *chunky* ber-shadow solid, SFX `envelopeOpen` & `tap`.
  - `QuizScene.tsx`: kartu kuis *chunky* + deretan stempel progres (`1..N`) + reaksi goyang saat salah (`error` SFX) & stempel pop saat benar (`stamp` SFX).
  - `LetterScene.tsx`: kertas surat bergaris + aksen *washi tape* CSS + paragraf hangat & tanda tangan `Caveat`.
  - `FinaleScene.tsx`: **`ScratchPolaroid`** (`scratchable` + tombol *"Buka foto langsung"*) + pemilih foto bila >1 foto + **`KeepsakeCard` (`variant="ticket"`)** + konfeti `@/lib/confetti` + `celebrate` SFX.
- Pastikan integrasi `SoundTogglePill` & `requestStartGiftMusic()` tetap bekerja sinkron di klik pertama (`SceneRunner.tsx`).
- Pastikan **0** impor `gsap` pada seluruh pohon modul `birthday-story`.
- **Commit:** `feat(birthday-story): redesign scenes with playful tactile storybook style`.

### Task 3 — Rombak `anniversary` (*Storybook Expedition + Day-to-Night Romantic Arc*)
- Perbarui `templates/anniversary/scenes/`:
  - `AnniversaryScrollExperience.tsx`: pasang **`NightAtmosphereLayer`** yang aktif saat `LetterSection` (atau bagian akhir bila surat dimatikan) masuk viewport, plus trigger pelepasan lentera saat `"Ya"` dipilih di `InteractiveSection` atau saat mencapai `ClosingSection`, dan integrasikan `SoundTogglePill`.
  - `HookSection.tsx` & `HeroSection.tsx`: perhalus kartu pembuka ekspedisi & lencana pasangan dengan tekstur kertas siang hangat.
  - `TimelineSection.tsx`: rombak menjadi **Peta Jalur Pos Kenangan** (`3–8` item) dengan jalur SVG berputus-putus, nomor pos interaktif, tracker stempel progres (`x/N pos`), dan kartu pos/polaroid miring.
  - `GallerySection.tsx`: polaroid miring bergantian dengan lencana nomor kenangan; pertahankan lightbox focus-trap `Tab`/`Shift+Tab`/`Escape`/panah.
  - `LetterSection.tsx`: bungkus pembuka surat dengan **`WaxSealEnvelope` (`variant="romantic"`)** di atas fase malam berbintang, kertas surat bergaris berkontras tinggi (`>= 4.5:1`), pertahankan tombol *"Tampilkan seluruh surat"*.
  - `InteractiveSection.tsx`: pertahankan arena tombol menghindar ramah touch/keyboard (`SAFE_ARENA_SLOTS`), tambah callback pelepasan lentera + SFX `celebrate` + `@/lib/confetti`.
  - `ClosingSection.tsx`: hadirkan **`KeepsakeCard` (`variant="boarding-pass"`)** dengan pasangan, tanggal, pesan penutup, dan barcode SVG dekoratif.
- Pastikan `gsap` tetap **hanya** diimpor dinamis di `scroll-motion.ts` melalui `AnniversaryScrollLoader.tsx`.
- **Commit:** `feat(anniversary): redesign with expedition map, wax-seal letter, night lanterns, and boarding pass`.

### Task 4 — Rombak `greeting-lite` (*Warm Tactile Stationery & Keepsake Card*)
- Perbarui `templates/greeting-lite/scenes/`:
  - `CoverScene.tsx`: **`WaxSealEnvelope` (`variant="stationery"`)** dengan lencana `occasionMeta.badge` & warna adaptif `occasionMeta.tone`, memicu `requestStartGiftMusic()` + SFX lembut saat dibuka.
  - `MessageScene.tsx`: kartu kertas surat hangat bertekstur lembut dengan bingkai sudut kartu pos.
  - `PhotosScene.tsx`: polaroid mini miring bergantian (1–4 foto) dengan caption `Caveat`.
  - `ClosingScene.tsx`: **`KeepsakeCard` (`variant="postmark"`)** dengan cap stempel pos SVG, tetap **0 konfeti** untuk `maaf`/`terima_kasih`/`custom`.
- Pastikan **0** impor `gsap` pada seluruh pohon modul `greeting-lite`.
- **Commit:** `feat(greeting-lite): redesign scenes as warm tactile stationery keepsake`.

### Task 5 — Audit & Poles UI Lintas 3 Template × 5 Preset Tema (`impeccable`) + Pembaruan `DESIGN.md`
- Jalankan review `impeccable` (`layout`, `typeset`, `animate`, `critique`, `audit`, `polish`) pada:
  - 3 template (`birthday-story`, `anniversary`, `greeting-lite`)
  - 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) termasuk transisi fase malam di `anniversary`
  - 3 `MotionStyle` (`calm`, `playful`, `cinematic`) dan `prefers-reduced-motion: reduce`
  - Viewport mobile `360×800` dan desktop `1280×800` (cek tidak ada overlap antara `SoundTogglePill`, `MusicPlayer`, dan tombol `"Atur Demo"` / `"Laporkan"`).
- Perbarui `DESIGN.md` (menambahkan `--font-playful` & primitif taktil baru sambil tetap merujuk 5 preset `docs/TEMPLATES.md §4`) dan `docs/ASSETS.md` (mencatat font `Fredoka` via `next/font/google`).
- **Commit:** `polish(templates): audit contrast, motion, and mobile ergonomics across 5 presets`.

### Task 6 — Gerbang Verifikasi Ketat, Isolasi GSAP, & Uji Browser Playwright MCP (`verification-before-completion`)
- Sinkronkan ke `$HOME/.cache/temu_gift-exec` dan jalankan semua gerbang:
  1. Apps Script: `npm run test` (`19/347` tetap lulus, `git diff apps-script/` kosong).
  2. Frontend: `npm run lint` (`0` error), `npx tsc --noEmit` (`0` error), `npm run test` (seluruh Vitest lulus termasuk `tests/sfx.test.ts`), `NEXT_TEST_WASM_DIR=... npx next build --webpack` (`19/19` rute statis).
  3. **Bukti Isolasi Chunk GSAP & Sanitasi `out/`:**
     - `0` impor statis `gsap` di sumber; `0` chunk GSAP pada `/`, `/demo/birthday-story`, `/demo/greeting-lite`, `/pesan/birthday-story`, `/pesan/greeting-lite`, `/404.html`.
     - `0` Google Fonts CDN, `0` `dangerouslySetInnerHTML`, `0` rahasia, `0` nama/aset pribadi dari referensi.
  4. **Uji Browser Playwright MCP pada server lokal `out/` ber-CSP ketat (`public/_headers`) di `360×800` & `1280×800`:**
     - `/`: 0 console error, 0 overflow.
     - `/demo/birthday-story`: buka amplop segel -> jawab kuis -> baca surat -> buka polaroid (uji tombol *"Buka foto langsung"* & scratch) -> tiket penutup + konfeti -> **0 console error, 0 overflow**.
     - `/demo/anniversary`: klik *"Mulai Cerita"* -> scroll peta jalur pos & stempel -> buka amplop segel di fase malam -> klik tombol menghindar & `"Mau banget!"` -> lentera & *boarding pass* penutup -> **0 console error, 0 overflow**.
     - `/demo/greeting-lite`: buka amplop -> pesan -> polaroid mini -> kartu pos penutup (termasuk uji `occasion: "maaf"` tanpa konfeti) -> **0 console error, 0 overflow**.
     - `/g/demo-sari-bimo` & `/g/demo-sari-kunci`: uji unlock salah & benar, `0` kebocoran DOM sebelum unlock, `0` console error.

### Task 7 — Code Review, `DECISIONS.md`, Handoff, & Opsi Penutupan Branch
- Jalankan `requesting-code-review` terhadap seluruh diff `master..HEAD`, perbaiki semua temuan Critical/Important (dan verifikasi ulang gerbang).
- Catat keputusan teknis & hasil verifikasi di `docs/DECISIONS.md`.
- Tulis `docs/handoff/fase-6.md` berisi ringkasan perubahan, hasil verifikasi, dan panduan uji manual HP/preview Cloudflare Pages sebelum produksi.
- Sajikan opsi `finishing-a-development-branch` (tanpa melakukan `merge` atau `push` secara otomatis).
