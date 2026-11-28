# Handoff Fase 0 — Bootstrap + Spike Teknis

**Tanggal:** 28 November 2026
**Status:** Fase 0 selesai; seluruh 5 uji spike teknis (a)–(e), `setupDatabase()`, dan `Drive.Files.remove` **LULUS (GO untuk lanjut)**.
**Branch aktif:** `master` (repo lokal tanpa remote git yang dikonfigurasi; opsi integrasi branch diserahkan ke pemilik via `finishing-a-development-branch`).

---

## Ringkasan Pencapaian & Referensi Artefak

- **Rencana Fase 0:** `docs/plans/fase-0.md`
- **Keputusan teknis & hasil uji nyata Spike (a)–(e):** `docs/DECISIONS.md` (termasuk penutupan Catatan Ambiguitas #2: `trailingSlash: false` + `_redirects` `/g/* /g 200`).
- **Frontend Next.js 16.4.6 (`output: 'export'`):**
  - Konfigurasi: `package.json` (`next@^16.4.6`, `react@^19.3.1`, `tailwindcss@^4.3.5`, `zod`, `framer-motion`, `canvas-confetti`, `lucide-react`, `browser-image-compression`, `typescript@^5.9.3`), `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `.env.example`.
  - Abstraksi API: `lib/api/{types.ts,gas.ts,index.ts}` (`GiftApi` + `POST text/plain;charset=utf-8` + amplop `{ok, data | error}`).
  - Placeholder & Cloudflare Pages: `app/layout.tsx` (font lokal `next/font/google`, tanpa URL Google Fonts eksternal di `out/`), `app/globals.css`, `app/page.tsx`, `app/{g,preview,kelola,lacak}/page.tsx`, `public/_redirects`, `public/_headers`.
- **Backend Apps Script (`apps-script/`):**
  - Tooling `clasp` v3.4.1 + bundler `esbuild` (`apps-script/build.mjs`) + manifest `apps-script/appsscript.json` (V8, Drive Advanced Service v2, `USER_DEPLOYING`, `ANYONE_ANONYMOUS`) + `.clasp.json.example` (`.clasp.json` lokal di-gitignore).
  - Fungsi murni + Vitest (16/16 lulus): `apps-script/src/core/{crypto.ts,schema.ts,envelope.ts}` dan `apps-script/tests/{crypto,schema,envelope}.test.ts`.
  - Layanan GAS: `apps-script/src/{sheets.ts,drive.ts,Code.ts}` (`setupDatabase()` idempoten ber-`LockService`, `ping`, dan endpoint bantu spike).
- **Lingkungan live uji:**
  - Apps Script ter-push dan ter-deploy sebagai Web App (`@7`), `setupDatabase()` terverifikasi `ok: true` pada seluruh 8 tab, 20 file uji `_spike` telah dibersihkan permanen melalui `Drive.Files.remove`.
  - Preview Cloudflare Pages aktif di `https://temu-waktu-gift-spike.pages.dev` (dibuat melalui `wrangler pages project create --force`).

---

## Hal yang Belum Selesai / Tindak Lanjut Segera

1. **Tindakan manual pemilik (keamanan):** Hapus Script Property sementara `SPIKE_SECRET` di Apps Script Editor (**Project Settings → Script Properties**) karena seluruh uji spike sudah selesai dan folder `_spike` sudah bersih.
2. **Pembersihan endpoint spike:** Saat masuk Fase 1, ganti/hapus endpoint sementara `spike_latency`, `spike_upload`, `spike_cleanup` dari `apps-script/src/Code.ts` dan panel uji spike dari `app/page.tsx`.
3. **Pengujian iOS Safari:** Spike (e) sudah lulus di WhatsApp in-app browser Android; iOS Safari belum diuji dan tetap menjadi target verifikasi pada Fase 1 dan Fase 5.
4. **Catatan lingkungan Android lokal:** Karena `/sdcard/temu_gift` berada pada mount FUSE `noexec` tanpa symlink, instalasi/eksekusi lokal di perangkat Android dijalankan lewat cache f2fs `$HOME/.cache/temu_gift-exec` (dengan `@next/swc-wasm-nodejs@16.4.6 --no-save`, `--webpack`, `NEXT_TEST_WASM_DIR`). Di desktop atau Cloudflare Pages CI, jalankan standar `npm ci && npm run build`.

---

## Langkah Berikutnya (Untuk Sesi Agen Berikutnya)

Sesuai urutan `docs/SKILLS_WORKFLOW.md` §3 dan §7:
1. **Jalankan `impeccable init` (alias `teach`) satu kali** sebelum membangun UI pertama (gunakan panduan jawaban di `docs/SKILLS_WORKFLOW.md` §5; pastikan `DESIGN.md` **merujuk** ke 5 preset di `docs/TEMPLATES.md` §4 tanpa menggantinya, dan font tetap lewat `next/font` tanpa CDN).
2. **Mulai Fase 1 — Fondasi + template `birthday-story`** (baca `docs/ARCHITECTURE.md` §4, §6, §9, §10, `docs/TEMPLATES.md` §1, §4, §5, §6, dan `docs/ANTIGRAVITY_PROMPTS.md` Bagian C > Fase 1):
   - Tulis rencana ke `docs/plans/fase-1.md` dan tunggu persetujuan `"lanjut"`.
   - Bangun fungsi murni `apps-script/src/core/` (validasi `gift.json` `birthday-story`, `canTransition`, generator `order_code`/`public_id`, token HMAC manage/unlock memakai `timingSafeEqual` dari `core/crypto.ts`, hash password HMAC+salt, validasi embed URL) dengan TDD Vitest.
   - Implementasi action Fase 1 (`ping`, `getPublicConfig` dengan `CacheService`, `getGift`, `unlock`, `view` + rate limit `CacheService`), `TemplateDefinition`, `SceneRunner`, 5 preset tema (`lib/themes.ts`), `MusicPlayer`, template `birthday-story` ber-`demoContent` fiktif, halaman `/g` & `/demo/[templateId]`.
   - Jaga aturan jeda latensi Spike (c): sediakan layar pembuka/loading di `/g` untuk menutupi jeda 2–3,5 detik dan kembalikan seluruh data `getGift` dalam satu panggilan tunggal.

---

## Suggested Skills (Untuk Sesi Berikutnya)

- **Konteks desain (sebelum Fase 1):** `impeccable` (sub-perintah `init` / `teach` — **bukan** skill `teach` milik mattpocock).
- **Fase 1 (mengikuti `docs/SKILLS_WORKFLOW.md` §3):**
  - `writing-plans` (superpowers) → `docs/plans/fase-1.md`
  - `executing-plans` atau `subagent-driven-development` (superpowers)
  - `test-driven-development` (superpowers) khusus untuk `apps-script/src/core/` dan skema `zod`
  - `impeccable` (sub-perintah `critique`, `audit`, `polish`, lalu `document` untuk membekukan token ke `DESIGN.md`)
  - `verification-before-completion` (superpowers)
  - `requesting-code-review` (superpowers)
  - `finishing-a-development-branch` (superpowers)
  - `handoff` (mattpocock) → `docs/handoff/fase-1.md`
