# Handoff Fase 6 — Redesign 3 Template (Arah A: Tactile & Nuansa Berbeda)

**Tanggal:** 22 Desember 2026  
**Cabang:** `fase-6-template-redesign` -> digabung lokal ke `master` (tanpa `git push` ke remote)  
**Kompatibilitas Backend:** 100% kompatibel dengan Google Apps Script **`@11`** (`0` perubahan di `apps-script/`, `templates/*/schema.ts`, `lib/order-schema.ts`, dan `DynamicForm.tsx`).  
**Status Code Review & Verifikasi:** Seluruh temuan Critical/Important pada review cabang telah diperbaiki (`d0ee5f8`) dan seluruh gerbang verifikasi (Apps Script, Frontend lint/tsc/Vitest/build, isolasi GSAP, dan Playwright MCP ber-CSP ketat) lulus bersih.

---

## 1. Ringkasan Perubahan Fase 6

1. **Tipografi & Utility Taktil Lokal (`app/layout.tsx`, `app/globals.css`, `DESIGN.md`, `docs/ASSETS.md`):**
   - Menambahkan font `Fredoka` (`500`, `600`, `700`, `--font-playful`) via `next/font/google` (terbundel lokal `.woff2`, `0` CDN).
   - Menambahkan kelas tekstur & animasi ringan berbasis CSS variables 5 preset tema: `.gift-paper-dots`, `.gift-letter-lines`, `.gift-stationery-grain`, `.gift-chunky-btn`, serta keyframes `gift-twinkle`, `gift-firefly`, `gift-lantern-rise`, `gift-shake`, `gift-stamp-pop`, dan `gift-seal-pulse` (semuanya dinonaktifkan di `@media (prefers-reduced-motion: reduce)`).
2. **Engine Micro-SFX & Primitif Taktil Bersama (`lib/sfx.ts`, `lib/tactile-helpers.ts`, `components/gift/`):**
   - `lib/sfx.ts` + `tests/sfx.test.ts` (7 tes TDD): sintesis Web Audio (`tap`, `stamp`, `error`, `envelopeOpen`, `celebrate`), preferensi `temu_gift_sfx_v1` di `localStorage`, serta `triggerHaptic()` yang aman SSR.
   - `lib/tactile-helpers.ts` + `tests/tactile-helpers.test.ts` (3 tes TDD): kalkulasi rasio gosokan kanvas dan progres stempel pos timeline.
   - 5 komponen baru: `SoundTogglePill.tsx`, `WaxSealEnvelope.tsx` (`playful`/`romantic`/`stationery`), `ScratchPolaroid.tsx` (`<canvas willReadFrequently>` + tombol `"Buka foto langsung"`), `NightAtmosphereLayer.tsx` (bintang/kunang-kunang/lentera deterministik), dan `KeepsakeCard.tsx` (`ticket`/`boarding-pass`/`postmark`).
   - Pembaruan `UnlockScene.tsx` (lipatan amplop + goyang + SFX tanpa mengubah kontrak keamanan) dan `SceneRunner.tsx` (integrasi `SoundTogglePill` di header `steps`).
3. **Rombakan 3 Template:**
   - **`birthday-story` (*Playful Tactile Storybook & Celebration*):** `IntroScene` (amplop segel `playful` + `requestStartGiftMusic()` sinkron + kartu stiker `Fredoka`), `QuizScene` (stempel progres `1..N`, goyang saat salah, pop saat benar), `LetterScene` (kertas bergaris 32px + selotip washi tape), dan `FinaleScene` (`ScratchPolaroid` + pemilih foto + `KeepsakeCard` `ticket` + konfeti `@/lib/confetti`).
   - **`anniversary` (*Storybook Expedition + Day-to-Night Romantic Arc*):** `LoadingHookStage` & `HeroSection` (kartu ekspedisi & lencana pasangan), `TimelineSection` (Peta Jalur Pos Kenangan + tracker stempel progres), `GallerySection` (polaroid miring + lightbox focus-trap stabil), `LetterSection` (fase malam berbintang + `WaxSealEnvelope` `romantic` + kertas bergaris), `InteractiveSection` (tombol penghindar ramah touch + pelepasan lentera + konfeti), dan `ClosingSection` (`KeepsakeCard` `boarding-pass` + footer berkontras tinggi). `gsap` tetap hanya dimpor dinamis di `scroll-motion.ts`.
   - **`greeting-lite` (*Warm Tactile Stationery & Keepsake Card*):** `CoverScene` (`WaxSealEnvelope` `stationery` + badge `occasion`), `MessageScene` (bingkai sudut kartu pos + efek ketik), `PhotosScene` (1–4 polaroid mini), dan `ClosingScene` (`KeepsakeCard` `postmark`, tetap `0` konfeti & `0` SFX `celebrate` untuk `maaf`/`terima_kasih`/`custom`).

---

## 2. Daftar Commit pada Cabang `fase-6-template-redesign`

- `87376b4` — `docs(fase-6): add template redesign spec and implementation plan`
- `1d9f1c0` — `feat(design): add Fredoka next/font and tactile surface/atmosphere CSS utilities`
- `144239f` — `feat(gift): add Web Audio SFX engine and shared tactile gift primitives`
- `dcf8707` — `feat(birthday-story): redesign scenes with playful tactile storybook style`
- `7552502` — `feat(anniversary): redesign with expedition map, wax-seal letter, night lanterns, and boarding pass`
- `e2f8105` — `feat(greeting-lite): redesign scenes as warm tactile stationery keepsake`
- `01710fa` — `polish(templates): audit contrast, motion, and mobile ergonomics across 5 presets`
- `7831f09` — `fix(scratch): set willReadFrequently and preserve status announcement on reveal`
- `d0ee5f8` — `fix(a11y,contrast): resolve code review ARIA, focus, and night-outline findings`
- Commit dokumentasi `docs(fase-6): record template redesign decisions, verification, and handoff`

---

## 3. Ringkasan Hasil Verifikasi (`d0ee5f8`)

| Pemeriksaan | Hasil | Bukti Terukur |
|---|---|---|
| `git diff master -- apps-script/` | **BERSIH** | `0` baris berubah di backend Apps Script maupun skema `gift.json` |
| Apps Script `npm run test` | **LULUS** | **19 file / 347 tes** (Vitest) |
| Frontend `npm run lint` & `npx tsc --noEmit` | **LULUS** | `0` error / `0` warning |
| Frontend `npm run test` | **LULUS** | **19 file / 166 tes** (termasuk `tests/sfx.test.ts` & `tests/tactile-helpers.test.ts`) |
| Frontend `npx next build --webpack` | **LULUS** | **19/19 rute statis**; font `Fredoka` `.woff2` terbundel lokal |
| Isolasi GSAP & Sanitasi `out/` | **LULUS** | `0` impor statis `gsap`; 4 chunk GSAP hanya di `anniversary` (`0` leak di `/`, `/demo/{birthday-story,greeting-lite}`, `/pesan/{birthday-story,greeting-lite}`, `/syarat`, `/privasi`, `/404.html`); `0` CDN Google Fonts; `0` `dangerouslySetInnerHTML`; `0` rahasia |
| Playwright MCP pada `out/` Ber-CSP Ketat (`360×800` & `1280×800`) | **LULUS** | `/`, `/demo/birthday-story` (incl. pointer scratch `<canvas>` & `"Buka foto langsung"`), `/demo/greeting-lite`, `/demo/anniversary` (incl. peta pos, lightbox, fase malam `nightOpacity: "1"`, tombol menghindar, `boarding-pass`), `/g/demo-sari-bimo`, `/g/demo-sari-kunci` (`0` bocor pra-unlock, unlock `"bintang25"`), `prefers-reduced-motion`: **0 console error, 0 warning, 0 page error, 0 horizontal overflow** |
| Whole-Branch Code Review (`master..HEAD`) | **ADDRESSED** | 1 Critical & 4 Important diperbaiki di `d0ee5f8` dan diverifikasi ulang penuh |

---

## 4. Yang Sudah Diuji Otomatis vs Panduan Uji Manual HP

### Sudah Diuji Otomatis (Terverifikasi di `out/` Ber-CSP `public/_headers`)
- Seluruh unit test murni (`lib/sfx.ts`, `lib/tactile-helpers.ts`, skema 3 template, `lib/themes.ts` WCAG AA, `lib/confetti.ts`), build statis `19/19` rute, isolasi chunk GSAP, dan alur browser Playwright desktop/mobile `360×800` & `1280×800` (termasuk `/g/demo-sari-bimo` & `/g/demo-sari-kunci` live terhadap `@11`).

### Belum Bisa Diuji Otomatis (Panduan Uji Manual Pemilik di HP / Preview Cloudflare Pages)
1. **Audio Web Audio SFX & Musik MP3 Bersamaan di Perangkat Nyata (iOS Safari & Android Chrome / WhatsApp In-App Browser):**
   - Uji apakah mengetuk segel amplop (`WaxSealEnvelope`) memicu bunyi chime `envelopeOpen` sekaligus memulai lagu library (`Hangat Senja` / `Langkah Manis`) dengan lancar, dan apakah pil mute `SoundTogglePill` memutus SFX tanpa mengganggu musik latar.
2. **Ergonomi Gosok Jari Nyata (`ScratchPolaroid`) & Scroll Atmosfer Malam di HP Asli:**
   - Pastikan menggosok foil di `FinaleScene` (`birthday-story`) terasa responsif di layar sentuh tanpa memicu *pull-to-refresh* atau gulir halaman tidak sengaja, dan transisi siang → malam + lentera di `anniversary` terasa mulus di HP kelas menengah.
3. **Inspeksi Visual Lintas 5 Preset Tema di Preview Cloudflare Pages:**
   - Deploy preview branch `fase-6-template-redesign` (`wrangler pages deploy ... --branch=fase-6-template-redesign`) lalu cek kelima preset via tombol `"Atur Demo"` pada `/demo/birthday-story`, `/demo/anniversary`, dan `/demo/greeting-lite`.


---

## 5. Pembaruan UAT Mobile (22 Desember 2026)

Perbaikan berdasarkan temuan uji manual pemilik di HP pada branch `fase-6-template-redesign`:
1. **Progressive reveal bertahap `anniversary`:** `InteractiveSection` dan `ClosingSection` tidak di-mount sebelum segel amplop surat dibuka dan tombol lanjut (`"Lanjut ke Pertanyaan"` → `"Ya"` → `"Buka Boarding Pass Kenangan"`, atau `"Tetap lanjut ke penutup"` setelah 5× dodge) ditekan; `data-anniv-reveal=""` dilepas dari section dinamis; seluruh state tahap di-reset saat `"Putar ulang cerita"`.
2. **Progressive reveal tiket `birthday-story`:** di `FinaleScene`, thumbnail foto, `KeepsakeCard` (`KADO ULANG TAHUN`), footer, dan konfeti/SFX `celebrate` ditunda sampai `ScratchPolaroid` terbuka (lewat gosokan atau `"Buka foto langsung"`), kecuali bila tanpa foto atau `prefers-reduced-motion: reduce`.
3. **Stabilitas hitbox tombol segel amplop (`app/globals.css`):** `@keyframes gift-seal-pulse` diubah dari `transform: scale(...)` menjadi halo `box-shadow`.
4. **Verifikasi Ulang:** Apps Script `19/347` tes lulus (`git diff master -- apps-script/` kosong), Frontend `lint` / `tsc` / `19/166` tes / `19/19` build statis lulus, `0` leak GSAP, dan Playwright MCP `360×800` ber-CSP ketat membuktikan seluruh transisi `0 → 1` serta klik langsung tombol segel berhasil dengan **0 console error, 0 warning, 0 page error, dan 0 horizontal overflow**.

### Konfirmasi Uji Manual HP Final & Status Merge
- **Preview Cloudflare Pages Teruji:** https://fase-6-template-redesign.temu-waktu-gift-spike.pages.dev (deployment `ea481716`).
- **Status Uji Manual HP (Pemilik):** **Lulus** — tampilan dan alur interaksi baru (`anniversary` progressive reveal, `birthday-story` scratch-to-ticket reveal, `greeting-lite`, dan stabilitas tombol segel) dikonfirmasi pas dan rapi di HP pada 22 Desember 2026.
- **Integrasi Branch:** Digabung lokal ke `master` (Opsi 1 `finishing-a-development-branch`, tanpa `git push` ke remote).
