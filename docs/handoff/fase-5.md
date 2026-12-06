# Handoff Fase 5 — Rilis (Landing Page, Legal Draf, OG Statis, 404, `[MED-2]`, Uji Beban & Sanitasi)

**Tanggal:** 6 Desember 2026  
**Cabang:** `fase-5` -> digabung lokal ke `master` (tanpa `git push` ke remote)  
**Status Code Review:** **Approved** (`cacbe8d..9488c4a`: 0 Critical, 0 Important; putaran perbaikan minor `da90570` seluruhnya **ADDRESSED** tanpa regresi)  
**Status Backend Live Teruji:** Apps Script Web App **`@11`** (`AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa`) — sudah mendukung verifikasi Cloudflare Turnstile fail-closed/bypass sehingga tidak memerlukan perubahan kode backend pada Fase 5.

---

## 1. Ringkasan Capaian Fase 5

1. **Helper Murni & TDD (`lib/` & `tests/`):**
   - `lib/site-config.ts`, `lib/marketing.ts`, `lib/turnstile.ts`, dan `lib/order-bootstrap.ts` dibangun dengan TDD (tes merah → hijau), menambah 36 tes unit baru (`tests/site-metadata.test.ts`, `tests/marketing.test.ts`, `tests/turnstile.test.ts`, `tests/order-bootstrap.test.ts`).
2. **Gambar OG Statis `1200×630` PNG, Metadata Marketing, `robots.ts`, `sitemap.ts`, & `_headers` Final:**
   - `public/og/og-default.png` (`1200×630` PNG valid, `50.891` bytes, palet `rose`, 0 data pribadi) tercatat di [docs/ASSETS.md](../ASSETS.md).
   - `app/robots.ts` dan `app/sitemap.ts` memakai `export const dynamic = "force-static"` (kompatibel `output: 'export'`); `robots.txt` memblokir `/g`, `/preview`, `/kelola`, `/lacak`, `/pesan`, sedangkan `sitemap.xml` hanya memuat 6 rute marketing publik.
   - Metadata `openGraph` & `twitter` generik dipasang di `app/layout.tsx`, `app/g/layout.tsx`, `app/demo/[templateId]/page.tsx`, `app/page.tsx`, `app/syarat/page.tsx`, dan `app/privasi/page.tsx`.
   - `public/_headers` difinalisasi dengan origin resmi `https://challenges.cloudflare.com` pada `script-src` & `frame-src`, mempertahankan `X-Robots-Tag: noindex, nofollow` pada seluruh rute privat dan `frame-ancestors 'none'`.
3. **Landing Page Penuh, Navigasi Mobile Aksesibel, & Halaman Legal Draf:**
   - `app/page.tsx`, `app/syarat/page.tsx`, `app/privasi/page.tsx`, dan `components/marketing/LegalDocumentLayout.tsx` dipertahankan sebagai **Server Component** (mengekspor `metadata` `index, follow`), sementara `PublicConfigProvider`, `SiteHeader` (menu hamburger `min-h-[44px]`, `Escape`, focus restore), `SiteFooter` (kontak WhatsApp admin dinamis), dan `LandingPricingSection` (harga dinamis + skeleton + fallback tanpa harga hardcoded) dipisah ke komponen `"use client"`.
   - Landing page menyajikan Hero (tanpa statistik/testimoni fiktif), Cara Kerja (3 langkah), Katalog 3 template (`Lihat Demo` & `Buat Sekarang`), Harga satu paket dinamis, FAQ Bahasa Indonesia, dan Footer.
   - `/syarat` dan `/privasi` mengikuti kerangka `docs/PRD.md` Lampiran A, bertanda jelas **"Draf — Belum Ditinjau Ahli Hukum"**, menjelaskan secara jujur penyimpanan foto Google Drive ber-ID acak (baru dikirim setelah unlock bila ber-password) dan bukti bayar privat khusus admin, serta ditautkan dari footer dan `components/order/TermsSummaryModal.tsx`.
4. **Halaman `404` Ramah & Konsistensi Layar Status `/g`:**
   - `app/not-found.tsx` ditulis sebagai **pure Server Component** (tanpa `"use client"`/`ThemeProvider` klien) bergaya preset `rose` dengan tautan `/` dan `/lacak`.
   - `app/g/page.tsx` menyelaraskan layar status `EXPIRED`, `SUSPENDED`, `NOT_FOUND` (termasuk order terhapus/belum aktif), dan `!slug` (`min-h-[48px]`, border kontras `>= 3:1`, `try/catch` `loadGift`), serta menjaga tombol `"Laporkan"` (`ReportDialog`).
5. **Penutupan `[MED-2]` & Hardening UI (`impeccable`):**
   - `app/pesan/[templateId]/OrderWizardClient.tsx` menunda pemanggilan `createOrder` ke klik sadar tombol `"Mulai Susun Gift"` / `"Ya, Buat Draf Baru"` melalui `lib/order-bootstrap.ts` (0 panggilan `createOrder` pada kunjungan pasif).
   - `components/order/TurnstileWidget.tsx` terintegrasi pada `OrderWizardClient.tsx` dan `components/gift/ReportDialog.tsx` (**0** skrip eksternal saat `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong).
   - `impeccable audit`, `harden`, dan `polish` menutup isu offset anchor `scroll-mt-20`, `motion-reduce:transition-none`, kontras `midnight-gold` pada `ReportDialog`, guard `Rp0`, manajemen fokus keyboard, dan penjagaan dismiss modal saat `isSubmitting`.

---

## 2. Daftar Commit pada Cabang `fase-5`

- `ed40f41` — `feat(fase-5): tambah helper site-config, marketing, turnstile, dan order-bootstrap`
- `0512a02` — `feat(fase-5): tambah gambar OG statis, metadata marketing, robots/sitemap, dan CSP Turnstile`
- `311df52` — `feat(marketing,legal): build full landing page, accessible mobile nav, and draft legal pages`
- `f4edfdc` — `feat(pages): tambah halaman 404 ramah dan selaraskan layar status gift`
- `d8c3d76` — `feat(security): defer createOrder until buyer interaction and add optional Turnstile widget (MED-2)`
- `9488c4a` — `polish(ui): apply impeccable audit, harden, and polish across release surfaces`
- `da90570` — `fix(fase-5): harden modal dismiss guard, bootstrap error catch, and test coverage`
- `5650076` — `docs(fase-5): record plan, release decisions, load test, sanitization, and handoff`
- Commit pembaruan verifikasi pratinjau Cloudflare Pages & uji manual seluler sebelum merge lokal ke `master`.

---

## 3. Ringkasan Hasil Verifikasi (`da90570`)

| Pemeriksaan | Hasil | Detail Terukur |
|---|---|---|
| Apps Script `npm run test` | **LULUS** | **19 file / 347 tes** (Vitest) |
| Apps Script `npm run typecheck` & `build` | **LULUS** | `0` error; `dist/Code.js` + `dist/appsscript.json` |
| Frontend `npm run lint` & `npx tsc --noEmit` | **LULUS** | `0` error / `0` warning |
| Frontend `npm run test` | **LULUS** | **16 file / 153 tes** (Vitest) |
| Frontend `next build --webpack` | **LULUS** | **18/18 rute statis** (`/`, `/_not-found` -> `404.html`, `/syarat`, `/privasi`, `/robots.txt`, `/sitemap.xml`, `/demo/*`, `/pesan/*`, `/g`, `/preview`, `/kelola`, `/lacak`) |
| Isolasi GSAP & Bundel `out/` | **LULUS** | `156` file (`3,52 MB`), `49` JS chunk (`1,82 MB`), `0` impor statis `gsap`, `0` GSAP di luar `anniversary`, `0` Google Fonts CDN, `0` `dangerouslySetInnerHTML`, `0` rahasia, `0` skrip statis Turnstile saat env kosong |
| Uji Headless Chromium (`360×800` & `1280×800`) | **LULUS** | `0` overflow, `0` console/page error, target sentuh `>= 44px` (`48px` CTA), kontras `midnight-gold` `>= 7,95:1` / `8,61:1` |
| Uji Beban Apps Script `@11` (`30` & `50` concurrent `getGift`) | **LULUS (dengan catatan batas GAS)** | Skenario A (`30`): `30/30` HTTP 200 (p50 `4455 ms`, p95 `4802 ms`); Skenario B (`50`): `50/50` HTTP 200 (p50 `2804 ms`, p95 `3621 ms`), `0` error `429`/GAS; catatan batas teoritis 30 eksekusi simultan GAS dicatat di [docs/DECISIONS.md](../DECISIONS.md) |
| Verifikasi Sanitasi Penuh (§D) | **LULUS** | `0` nama nyata, `0` media pribadi, `0` aset karakter pihak ketiga, `0` URL repo lama, `0` rahasia tercommit di seluruh repo & riwayat git |
| Whole-Branch Code Review & Re-Review | **Approved** | `0` Critical, `0` Important; seluruh perbaikan minor (`da90570`) **ADDRESSED** |
| Tinjauan Arsitektur Akhir (`improve-codebase-architecture`) | **0 Blocker Pra-Rilis** | Laporan di `/data/user/0/com.agy/files/usr/tmp/architecture-review-fase5.html`; 4 kandidat pendalaman ditunda pasca-rilis |
| Deploy Pratinjau Cloudflare Pages (`fase-5`) | **Live & Terverifikasi** | `https://fase-5.temu-waktu-gift-spike.pages.dev` (`1976fb3f`); 9 rute HTTP status/header terverifikasi (sub-domain pratinjau `*.pages.dev` menambah `x-robots-tag: noindex` dari kebijakan pratinjau Cloudflare) |
| Uji Manual Perangkat Seluler (HP) | **Lulus (Pemilik)** | Dikonfirmasi langsung oleh pemilik proyek pada build pratinjau `fase-5` |

---

## 4. Checklist Go/No-Go Rilis (`docs/ANTIGRAVITY_PROMPTS.md` §C Fase 5)

Status jujur per 6 Desember 2026:

- [x] **Lint, typecheck, build, Vitest bersih.** (Terverifikasi pada `da90570`: Apps Script 19/347 tes + typecheck + build; Frontend lint + tsc + 16/153 tes + `next build --webpack` 18/18 rute.)
- [ ] **Alur penuh dicoba dengan order uji sungguhan (bayar, setujui, buka link, hapus) pada build Fase 5.** *(Alur penuh pernah lulus pada Fase 3 `@10`; perlu satu siklus uji end-to-end ulang setelah deploy frontend Fase 5 ke produksi/preview dengan `NEXT_PUBLIC_SITE_URL` & `NEXT_PUBLIC_API_URL` final, termasuk tombol `"Mulai Susun Gift"` & uji perangkat nyata iOS Safari + WhatsApp in-app browser.)*
- [x] **Tidak ada data pribadi nyata di repo, katalog, atau riwayat git.** (Lulus Verifikasi Sanitasi penuh §D pada seluruh repo, `docs/`, `public/`, dan seluruh riwayat git.)
- [ ] **Syarat dan Privasi telah ditinjau (atau rilis ditunda).** *(Tindakan pemilik: `/syarat` dan `/privasi` saat ini masih berstatus **Draf — Belum Ditinjau Ahli Hukum**; rilis komersial perlu menunggu tinjauan hukum final dan penghapusan penanda Draf.)*
- [x] **Hasil uji beban dan kuota Apps Script dicatat dan dapat diterima.** (Tercatat lengkap di [docs/DECISIONS.md](../DECISIONS.md): 30/30 & 50/50 HTTP 200 OK tanpa error kuota pada `@11`, disertai catatan risiko batas 30 eksekusi simultan platform GAS dan rencana migrasi `ARCHITECTURE.md §12`.)
- [ ] **Syarat layanan Cloudflare (penggunaan komersial) sudah dibaca.** *(Tindakan pemilik: verifikasi resmi Terms of Service Cloudflare Pages & Turnstile untuk penggunaan komersial sebelum peluncuran.)*
- [ ] **Akun Google proyek memakai verifikasi 2 langkah; hak akses Sheet/Drive dicek.** *(Tindakan pemilik: pastikan 2FA aktif di akun Google proyek, Sheet & folder `payment-proofs/` hanya dibagikan ke admin.)*
- [ ] **Prosedur ekspor/backup Sheet dan hapus data dipahami pemilik.** *(Tindakan pemilik: jadwalkan ekspor/backup berkala Google Sheet & pahami alur menu hapus permanen + rekonsiliasi Drive.)*
- [ ] **Nomor WA admin, QRIS, harga final terisi di tab `Settings` (+ `seedDefaultMusicTracks()` dijalankan).** *(Tindakan pemilik: tetapkan harga final Rp25.000–50.000, isi nomor WA admin & gambar QRIS produksi di tab `Settings`, jalankan `seedDefaultMusicTracks()` di Apps Script Editor, serta sinkronkan `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, dan opsional `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ↔ `TURNSTILE_SECRET` saat deploy produksi.)*

---

## 5. Hal yang Belum Bisa Diuji Otomatis

1. **Verifikasi akhir di domain produksi final & iOS Safari / WhatsApp card scraper:** Uji manual pratinjau `fase-5` di HP sudah lulus oleh pemilik, namun penyegaran kartu OG `og-default.png` dan `index, follow` penuh pada domain produksi custom (di luar subdomain pratinjau `*.pages.dev`) tetap perlu dicek saat rilis produksi.
2. **Uji live widget Cloudflare Turnstile** dengan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET` terisi (sebelumnya diverifikasi secara unit & mock di Chromium dengan skrip terblokir, belum dengan kunci Cloudflare aktif).
3. **Status `"ready"` `PublicConfigProvider` secara live di browser** terhadap URL produksi `/exec` yang sudah memiliki `admin_wa`, `price_idr`, dan `musicTracks` final.

---

## 6. Suggested Skills untuk Sesi Berikutnya (Integrasi Branch & Deploy Produksi)

- `superpowers:finishing-a-development-branch` — bila pemilik memutuskan merge ke `master` atau membuka PR dari `fase-5`.
- `superpowers:verification-before-completion` — setelah deploy preview/produksi Cloudflare Pages dengan `NEXT_PUBLIC_SITE_URL` & `NEXT_PUBLIC_API_URL` final (dan opsional `NEXT_PUBLIC_TURNSTILE_SITE_KEY`), verifikasi live HTTP headers (`_headers`), `robots.txt`, `sitemap.xml`, `og-default.png`, serta alur order penuh.
- `mattpocock:to-tickets` (opsional) — bila pemilik ingin mengubah 4 kandidat pasca-rilis dari `/data/user/0/com.agy/files/usr/tmp/architecture-review-fase5.html` menjadi backlog pasca-rilis.
