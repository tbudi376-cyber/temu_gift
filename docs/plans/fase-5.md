# Rencana Implementasi Fase 5 — Rilis (Landing Page, Legal Draf, OG Statis, 404, Penutupan `[MED-2]`, Uji Beban & Sanitasi)

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:subagent-driven-development` (disarankan bila subagent tersedia) atau `superpowers:executing-plans` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk logika murni baru (`lib/site-config.ts`, `lib/marketing.ts`, `lib/turnstile.ts`, `lib/order-bootstrap.ts`), WAJIB memakai `superpowers:test-driven-development` (tes merah dulu → implementasi minimal → tes hijau). Untuk kualitas UI (`/`, `/syarat`, `/privasi`, `404`, `OrderWizardClient`, `ReportDialog`, layar status `/g`), jalankan sub-perintah `impeccable`: `audit`, `harden`, dan `polish`. Bila menemukan bug atau tes gagal, gunakan `superpowers:systematic-debugging`. Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Menyiapkan Temu Waktu Gift untuk rilis penuh dengan landing page publik + navigasi mobile aksesibel, halaman legal draf (`/syarat`, `/privasi`), gambar OG statis PNG `1200×630` + `robots.txt` & `sitemap.xml` kompatibel `output: 'export'`, halaman `404` ramah + konsistensi layar status `/g`, penutupan `[MED-2]` (penundaan `createOrder` hingga interaksi nyata pertama + dukungan opsional Cloudflare Turnstile pada `createOrder` & `ReportDialog` beserta CSP final `public/_headers`), uji beban Apps Script 30–50 panggilan `getGift` bersamaan, serta verifikasi sanitasi penuh sebelum rilis.

**Architecture:** Frontend tetap Next.js 16 static export (`output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`) tanpa Route Handler runtime, Server Action, middleware, atau OG dinamis. Halaman marketing (`/`, `/demo/[templateId]`, `/syarat`, `/privasi`) bersifat Server Component indexable dengan metadata `openGraph`/`twitter` generik merujuk `/og/og-default.png` (`1200×630` PNG lokal), sedangkan data dinamis dari `getPublicConfig` (harga paket, masa aktif/tenggang, kontak WhatsApp admin) diambil satu kali di klien melalui `PublicConfigProvider` dengan skeleton & fallback ramah tanpa angka harga hardcoded. Penutupan `[MED-2]` memisahkan state machine inisialisasi order ke modul murni `lib/order-bootstrap.ts` (diuji Vitest TDD) sehingga kunjungan pasif ke `/pesan/[templateId]` tidak memanggil `createOrder` sampai pembeli menekan tombol mulai secara sadar; dukungan anti-bot opsional dienkapsulasi di `lib/turnstile.ts` dan `components/order/TurnstileWidget.tsx` yang memuat script resmi Cloudflare hanya bila `NEXT_PUBLIC_TURNSTILE_SITE_KEY` terisi (0 script eksternal bila kosong), selaras dengan verifikasi fail-closed yang sudah aktif di `apps-script/src/turnstile.ts` (`@11`). `app/robots.ts` dan `app/sitemap.ts` menggunakan `export const dynamic = "force-static"` sesuai dokumentasi Next.js 16 static export, dan `app/not-found.tsx` ditulis sebagai pure Server Component agar tidak menambah JS klien ke seluruh rute.

**Tech Stack:** Next.js 16.4.6 (`output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`), React 19, TypeScript 5.9, Tailwind CSS v4, Zod v4, Framer Motion, GSAP 3 (tetap terisolasi dinamis khusus `anniversary`), `lucide-react`, Cloudflare Pages (`public/_headers`, `public/_redirects`), Google Apps Script V8 (`@11` aktif), Vitest (frontend & Apps Script), Chromium headless lokal (`/data/user/0/com.agy/files/runtime/bin/chrome`) untuk merender `public/og/og-default.png` `1200×630`.

**Spec:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-4.md`, `docs/PRD.md` (Modul A, E, G, §6, §9, §11, Lampiran A), `docs/ARCHITECTURE.md` (§3, §10, §11), `docs/TEMPLATES.md` (§5, §6), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 5 & Bagian D), `docs/SKILLS_WORKFLOW.md` (§3), serta referensi Next.js 16 lokal di `node_modules/next/dist/docs/01-app/` (`not-found.md`, `robots.md`, `sitemap.md`, `static-exports.md`, `generate-metadata.md`).

---

## Global Constraints

- **Lingkup ketat Fase 5 SAJA:** Kerjakan hanya landing page penuh + navigasi publik, halaman legal draf (`/syarat`, `/privasi`), gambar OG statis `1200×630` PNG + `robots.txt` & `sitemap.xml`, halaman `404` ramah + konsistensi layar status `/g`, penutupan `[MED-2]` (penundaan `createOrder` + Turnstile opsional + `public/_headers` final), audit/harden/polish UI, pemeriksaan bundel/GSAP/a11y, uji beban Apps Script 30–50 konkurensi, verifikasi sanitasi penuh (§D), review kode, tinjauan arsitektur akhir, `DECISIONS.md`, dan handoff `fase-5.md`.
- **Dilarang menambah fitur "Bukan tujuan (v1)":** Tidak ada payment gateway otomatis, akun/login pembeli, susun ulang scene, upload MP3 bebas, multi-bahasa, notifikasi otomatis, atau analytics pihak ketiga.
- **Static Export & Konvensi Next.js 16:** `output: 'export'`, `trailingSlash: false`, `images.unoptimized: true`. `app/robots.ts` & `app/sitemap.ts` wajib mengekspor `export const dynamic = "force-static"`. `app/not-found.tsx` ditulis sebagai pure Server Component (tanpa `"use client"` / `ThemeProvider` klien) agar tidak membebani seluruh rute. Tidak ada `dangerouslySetInnerHTML`.
- **Kebijakan Nol CDN & Pengecualian Resmi Cloudflare Turnstile:** Font hanya via `next/font/google` (3 pasangan lokal `.woff2`), pustaka hanya dari npm. Script `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` **hanya** dimuat di klien apabila `NEXT_PUBLIC_TURNSTILE_SITE_KEY` terisi; bila kosong, 0 script eksternal dimuat. Penyesuaian CSP (`script-src` & `frame-src` untuk `https://challenges.cloudflare.com`) wajib dicatat eksplisit di `docs/DECISIONS.md`.
- **Desain, Kontras, & Bahasa:** Mengacu `DESIGN.md` & 5 preset `docs/TEMPLATES.md` §4 (default marketing: preset `rose`). Kontras WCAG AA `>= 4,5:1`, border kontrol `>= 3,0:1`, target sentuh `>= 44×44px` (`48px` untuk CTA/input utama), hormati `prefers-reduced-motion`, 0 statistik/testimoni fiktif yang seolah nyata, 0 harga permanen hardcoded. Seluruh teks UI berbahasa Indonesia konsisten dengan `CONTEXT.md`.
- **Isolasi GSAP & Privasi:** 0 GSAP pada `/`, `/syarat`, `/privasi`, `404`, `birthday-story`, dan `greeting-lite`. Halaman marketing (`/`, `/demo/[templateId]`, `/syarat`, `/privasi`) indexable (`index, follow`); halaman privat (`/g`, `/preview`, `/kelola`, `/lacak`, `/pesan`) tetap `noindex, nofollow` baik di metadata maupun `public/_headers`.
- **Backend Apps Script `@11`:** `apps-script/src/turnstile.ts`, `handleCreateOrder`, dan `handleReport` sudah mendukung verifikasi Turnstile fail-closed (bypass bila `TURNSTILE_SECRET` kosong) dan lulus 347 tes. Tidak perlu mengubah kode Apps Script kecuali ditemukan bug saat verifikasi/uji beban, sehingga deployment `@11` tetap sinkron.
- **Lingkungan Android Lokal (FUSE `noexec`):** Jalankan perintah test/lint/typecheck/build melalui cache f2fs `$HOME/.cache/temu_gift-exec` (`NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack`) tanpa menambahkan `@next/swc-wasm-nodejs` ke `package.json`.
- **Pemetaan Skill:** Jangan memakai paket `antislop` maupun `tdd` mattpocock. Laporan, rencana, keluaran perintah, dan pesan error wajib lengkap dan tidak dipadatkan.

---

## Peta Struktur File Fase 5

| File | Aksi | Tanggung Jawab |
|---|---|---|
| `lib/site-config.ts` | Create | Normalisasi `NEXT_PUBLIC_SITE_URL`, path OG default (`/og/og-default.png`), daftar rute marketing untuk `sitemap.ts` dan rute privat `disallow` untuk `robots.ts` |
| `lib/marketing.ts` | Create | Helper murni `buildAdminSupportWhatsappUrl`, `formatActiveDurationLabel`, data terstruktur cara kerja (3 langkah), manfaat satu paket, dan FAQ Bahasa Indonesia |
| `lib/turnstile.ts` | Create | Konstanta `TURNSTILE_SCRIPT_SRC`, `getTurnstileSiteKey`, `isTurnstileEnabled`, `canSubmitWithTurnstile` (murni, teruji TDD) |
| `lib/order-bootstrap.ts` | Create | Logika murni penundaan `createOrder` (`bootstrapOrderWizardInitial`, `startNewOrderSession`) untuk menutup `[MED-2]` secara teruji TDD |
| `public/og/og-default.png` | Create | Gambar Open Graph statis generik `1200×630` PNG lokal valid (palet `rose` `DESIGN.md`, 0 data/foto pribadi) |
| `app/robots.ts` | Create | Generator statis `out/robots.txt` (`dynamic = "force-static"`, `Disallow` rute privat, rujuk `sitemap.xml`) |
| `app/sitemap.ts` | Create | Generator statis `out/sitemap.xml` (`dynamic = "force-static"`, HANYA 6 rute marketing publik) |
| `app/layout.tsx` | Modify | Pasang `metadataBase`, `openGraph`, & `twitter` generik dengan `/og/og-default.png` (`1200×630`) |
| `app/g/layout.tsx` | Modify | Pastikan `openGraph`/`twitter` generik `/og/og-default.png` (tanpa bocoran isi gift) + `robots: noindex, nofollow` |
| `app/demo/[templateId]/page.tsx` | Modify | Lengkapi `openGraph`/`twitter` generik `/og/og-default.png` + `robots: index, follow` |
| `public/_headers` | Modify | Finalisasi CSP dengan `https://challenges.cloudflare.com` pada `script-src` & `frame-src`; pertahankan `X-Robots-Tag: noindex, nofollow` pada seluruh rute privat |
| `components/marketing/PublicConfigContext.tsx` | Create | Client provider tunggal yang memuat `giftApi.getPublicConfig()` 1 kali untuk bagian Harga & Footer (loading/ready/error + `reload`) |
| `components/marketing/SiteHeader.tsx` | Create | Header navigasi publik + menu hamburger mobile aksesibel (`min-h-[44px]`, `Escape`, focus restore) |
| `components/marketing/SiteFooter.tsx` | Create | Footer publik (`/syarat`, `/privasi`, `/lacak`, demo 3 template, kontak WhatsApp admin dinamis dari `getPublicConfig`) |
| `components/marketing/LandingPricingSection.tsx` | Create | Bagian harga satu paket dinamis dari `getPublicConfig` (skeleton loading, nominal Rupiah dinamis, fallback ramah tanpa harga hardcoded) |
| `components/marketing/LegalDocumentLayout.tsx` | Create | Layout halaman legal konsisten (`SiteHeader`, banner penanda `"Draf"`, konten editorial, `SiteFooter`) |
| `app/page.tsx` | Modify | Landing page penuh: Hero (0 statistik/testimoni fiktif), Cara Kerja 3 langkah, Katalog 3 template (Demo + Buat Sekarang), Harga Dinamis, FAQ Bahasa Indonesia, Footer, metadata indexable |
| `app/syarat/page.tsx` | Create | Halaman draf Syarat Layanan berdasarkan `PRD.md` Lampiran A, bertanda jelas "Draf", indexable |
| `app/privasi/page.tsx` | Create | Halaman draf Kebijakan Privasi berdasarkan `PRD.md` Lampiran A + keterbukaan jujur tautan Drive & bukti bayar privat, bertanda jelas "Draf", indexable |
| `components/order/TermsSummaryModal.tsx` | Modify | Tambahkan tautan ke halaman lengkap `/syarat` dan `/privasi` (`target="_blank" rel="noopener noreferrer"`) |
| `app/not-found.tsx` | Create | Halaman 404 ramah Bahasa Indonesia (pure Server Component, preset `rose`, tautan `/` dan `/lacak`, `noindex`) |
| `app/g/page.tsx` | Modify | Penyelarasan salinan & kontrol layar status `expired`/`suspended`/`deleted`/`NOT_FOUND` + tautan bantuan konsisten |
| `components/order/TurnstileWidget.tsx` | Create | Widget Cloudflare Turnstile opsional klien-only (return `null` & 0 script eksternal jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong) |
| `app/pesan/[templateId]/OrderWizardClient.tsx` | Modify | Tunda `createOrder` ke klik tombol `"Mulai Susun Gift"` via `lib/order-bootstrap.ts` + pasang `TurnstileWidget` & honeypot (menutup `[MED-2]`) |
| `components/gift/ReportDialog.tsx` | Modify | Tambah `TurnstileWidget` opsional + validasi `canSubmitWithTurnstile` & pengiriman `turnstileToken` ke `giftApi.report` |
| `tests/site-metadata.test.ts`, `tests/marketing.test.ts`, `tests/turnstile.test.ts`, `tests/order-bootstrap.test.ts` | Create | Suite tes Vitest TDD untuk seluruh helper murni Fase 5 + validasi file PNG `1200×630`, `robots()`, dan `sitemap()` |
| `docs/ASSETS.md`, `docs/DECISIONS.md`, `docs/handoff/fase-5.md` | Modify/Create | Catat `public/og/og-default.png`, keputusan CSP/Turnstile/`[MED-2]`, hasil uji beban Apps Script, hasil sanitasi §D, dan handoff + Checklist Go/No-Go Rilis |

---

## Rincian Tugas (Task-by-Task)

### Task 0: Persiapan Branch `fase-5` & Verifikasi Baseline

**Files:**
- Tidak ada berkas kode diubah; persiapan branch `fase-5` dari `master` (`cacbe8d`).

- [ ] **Step 1: Buat branch `fase-5` dari `master` bersih**
  - Run:
    ```bash
    export GIT_CONFIG_NOSYSTEM=1
    git status --short --branch
    git checkout -b fase-5
    ```
  - Expected: `Switched to a new branch 'fase-5'` dengan working tree bersih.

- [ ] **Step 2: Jalankan baseline test (Apps Script & Frontend) via cache f2fs Android**
  - Sinkronkan workspace ke `$HOME/.cache/temu_gift-exec` (tanpa menimpa `node_modules`), lalu jalankan:
    - Apps Script: `cd "$HOME/.cache/temu_gift-exec/apps-script" && npm run test`
      - Expected: **19 file / 347 tes PASS**.
    - Frontend: `cd "$HOME/.cache/temu_gift-exec" && npm run test`
      - Expected: **12 file / 117 tes PASS**.

---

### Task 1: Helper Murni `site-config`, `marketing`, `turnstile`, & `order-bootstrap` (TDD)

**Files:**
- Create: `lib/site-config.ts`
- Create: `lib/marketing.ts`
- Create: `lib/turnstile.ts`
- Create: `lib/order-bootstrap.ts`
- Test: `tests/site-metadata.test.ts`
- Test: `tests/marketing.test.ts`
- Test: `tests/turnstile.test.ts`
- Test: `tests/order-bootstrap.test.ts`

**Interfaces:**
- Produces in `lib/site-config.ts`:
  - `DEFAULT_SITE_URL = "https://gift.temuwaktu.example"`
  - `OG_DEFAULT_IMAGE_PATH = "/og/og-default.png"`
  - `OG_DEFAULT_IMAGE_WIDTH = 1200`, `OG_DEFAULT_IMAGE_HEIGHT = 630`
  - `getSiteUrl(raw?: string): string` (hanya menerima `http://` atau `https://`, buang trailing slash; fallback `DEFAULT_SITE_URL`)
  - `getMarketingSitemapPaths(): readonly string[]` (`["/", "/demo/birthday-story", "/demo/anniversary", "/demo/greeting-lite", "/syarat", "/privasi"]`)
  - `getPrivateDisallowPaths(): readonly string[]` (`["/g", "/g/", "/preview", "/preview/", "/kelola", "/kelola/", "/lacak", "/lacak/", "/pesan", "/pesan/"]`)
- Produces in `lib/marketing.ts`:
  - `buildAdminSupportWhatsappUrl(adminWa: string, message?: string): string | null` (memakai `normalizeWhatsappNumber` dari `lib/order-schema.ts`)
  - `formatActiveDurationLabel(activeDays: number): string` (mis. `365` → `"1 tahun (365 hari)"`, selain itu `"${days} hari"`)
  - `LANDING_STEPS: readonly { number: string; title: string; description: string }[]` (3 langkah)
  - `PACKAGE_BENEFITS: readonly string[]` (isi satu paket sesuai `PRD.md §2`)
  - `LANDING_FAQS: readonly { question: string; answer: string }[]` (6 FAQ Bahasa Indonesia)
- Produces in `lib/turnstile.ts`:
  - `TURNSTILE_SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"`
  - `getTurnstileSiteKey(raw?: string): string`
  - `isTurnstileEnabled(raw?: string): boolean`
  - `canSubmitWithTurnstile(input: { enabled: boolean; token: string }): { allowed: true } | { allowed: false; errorMessage: string }`
- Produces in `lib/order-bootstrap.ts`:
  - `StoredActiveDraft`, `ActiveOrderSession`
  - `BootstrapInitialOutcome`:
    - `{ status: "ready"; session: ActiveOrderSession; config: PublicConfigData | null; configWarning: string | null }`
    - `{ status: "awaiting_start"; config: PublicConfigData | null; configWarning: string | null; notice: string | null }`
    - `{ status: "error"; message: string; canAbandonStoredDraft: boolean; config: PublicConfigData | null; configWarning: string | null }`
  - `StartOrderOutcome`:
    - `{ ok: true; session: ActiveOrderSession }`
    - `{ ok: false; message: string }`
  - `bootstrapOrderWizardInitial(input: { template: RegisteredTemplate; api: Pick<GiftApi, "getPublicConfig" | "getOrder">; storage: OrderDraftStorage }): Promise<BootstrapInitialOutcome>`
  - `startNewOrderSession(input: { template: RegisteredTemplate; config: PublicConfigData | null; api: Pick<GiftApi, "createOrder">; storage: OrderDraftStorage; turnstileEnabled: boolean; turnstileToken?: string; honeypot?: string; previousOrderCode?: string }): Promise<StartOrderOutcome>`

- [ ] **Step 1: Tulis tes merah (failing tests) untuk `site-config`, `marketing`, `turnstile`, dan `order-bootstrap`**
  - `tests/site-metadata.test.ts`: uji `getSiteUrl` (trailing slash dihapus, URL non-http/javascript ditolak ke fallback, env kosong fallback), `getMarketingSitemapPaths` (tepat 6 rute marketing, 0 rute `/g`/`/pesan`/`/kelola`/`/preview`/`/lacak`), `getPrivateDisallowPaths`.
  - `tests/marketing.test.ts`: uji `buildAdminSupportWhatsappUrl` (`"081234567890"` → `"https://wa.me/6281234567890?text=..."`, `""` / `"abc"` → `null`), `formatActiveDurationLabel(365)` → `"1 tahun (365 hari)"`, `formatActiveDurationLabel(180)` → `"180 hari"`, `LANDING_STEPS.length === 3`, `LANDING_FAQS.length >= 5`.
  - `tests/turnstile.test.ts`: uji `getTurnstileSiteKey("  ")` → `""`, `isTurnstileEnabled("")` → `false`, `isTurnstileEnabled("0x4AAA")` → `true`, `canSubmitWithTurnstile({ enabled: false, token: "" })` → `{ allowed: true }`, `canSubmitWithTurnstile({ enabled: true, token: "   " })` → `{ allowed: false, errorMessage: ... }`, `canSubmitWithTurnstile({ enabled: true, token: "tok-ok" })` → `{ allowed: true }`.
  - `tests/order-bootstrap.test.ts`:
    - Kasus 1: `storage.readActiveDraft()` mengembalikan `null` → `bootstrapOrderWizardInitial` **TIDAK** memanggil `getOrder` maupun `createOrder`, hanya memanggil `getPublicConfig` sekali, dan mengembalikan `{ status: "awaiting_start", notice: null, config }`.
    - Kasus 2: `storage.readActiveDraft()` ada dan `getOrder` sukses `canEdit: true` dengan `templateId` cocok → mengembalikan `{ status: "ready", session: { ..., isResumedDraft: true } }` tanpa memanggil `createOrder`.
    - Kasus 3: `storage.readActiveDraft()` ada dan `getOrder` gagal dengan error terminal (`EXPIRED`, `NOT_FOUND`, `FORBIDDEN`) → memanggil `storage.clearActiveDraft`, mengembalikan `{ status: "awaiting_start", notice: "Draf sebelumnya sudah berakhir atau tidak lagi dapat diedit. Anda dapat memulai draf baru di bawah ini." }` (TIDAK auto-`createOrder`!).
    - Kasus 4: `storage.readActiveDraft()` ada dan `getOrder` gagal dengan error non-terminal (`SERVER_BUSY`, `INTERNAL`) → mengembalikan `{ status: "error", canAbandonStoredDraft: true }` tanpa menghapus draf lokal.
    - Kasus 5: `startNewOrderSession` dengan `turnstileEnabled: true` dan `turnstileToken: ""` → menolak langsung `{ ok: false }` tanpa memanggil `api.createOrder`.
    - Kasus 6: `startNewOrderSession` dengan `honeypot: "spam"` → menolak langsung `{ ok: false }` tanpa memanggil `api.createOrder`.
    - Kasus 7: `startNewOrderSession` valid → memanggil `api.createOrder` tepat 1 kali dengan `{ templateId, turnstileToken, honeypot: "" }`, menulis `storage.writeActiveDraft`, menghapus `previousOrderCode` cache jika berbeda, dan mengembalikan `{ ok: true, session: { ..., isResumedDraft: false } }`.

- [ ] **Step 2: Jalankan tes untuk memastikan gagal (RED)**
  - Run: `npx vitest run tests/site-metadata.test.ts tests/marketing.test.ts tests/turnstile.test.ts tests/order-bootstrap.test.ts`
  - Expected: FAIL karena modul `lib/site-config.ts`, `lib/marketing.ts`, `lib/turnstile.ts`, dan `lib/order-bootstrap.ts` belum ada.

- [ ] **Step 3: Implementasikan keempat modul murni secara minimal dan bersih**
  - Buat `lib/site-config.ts`, `lib/marketing.ts`, `lib/turnstile.ts`, dan `lib/order-bootstrap.ts` dengan tipe TypeScript ketat dan tanpa ketergantungan DOM global (storage disuntik lewat antarmuka `OrderDraftStorage`, ditambah factory `createBrowserOrderDraftStorage()` aman-SSR).

- [ ] **Step 4: Jalankan tes hingga seluruhnya hijau (GREEN)**
  - Run: `npx vitest run tests/site-metadata.test.ts tests/marketing.test.ts tests/turnstile.test.ts tests/order-bootstrap.test.ts`
  - Expected: 4 file PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add lib/site-config.ts lib/marketing.ts lib/turnstile.ts lib/order-bootstrap.ts tests/site-metadata.test.ts tests/marketing.test.ts tests/turnstile.test.ts tests/order-bootstrap.test.ts
  git commit -m "feat(core): add site config, marketing, turnstile, and deferred order bootstrap helpers"
  ```

---

### Task 2: Gambar OG Statis `1200×630` PNG, Metadata Marketing, `robots.ts`, `sitemap.ts`, & `public/_headers` Final

**Files:**
- Create: `public/og/og-default.png`
- Create: `app/robots.ts`
- Create: `app/sitemap.ts`
- Modify: `app/layout.tsx`
- Modify: `app/g/layout.tsx`
- Modify: `app/demo/[templateId]/page.tsx`
- Modify: `public/_headers`
- Modify: `docs/ASSETS.md`
- Test: `tests/site-metadata.test.ts` (tambah tes `robots()`, `sitemap()`, dan validasi binary header `public/og/og-default.png` `1200×630`)

**Interfaces:**
- Consumes: `getSiteUrl`, `getMarketingSitemapPaths`, `getPrivateDisallowPaths`, `OG_DEFAULT_IMAGE_PATH`, `OG_DEFAULT_IMAGE_WIDTH`, `OG_DEFAULT_IMAGE_HEIGHT` dari `lib/site-config.ts`.
- Produces:
  - `public/og/og-default.png` (PNG valid `1200×630`, palet `rose` `DESIGN.md`, generik tanpa data/foto pribadi).
  - `app/robots.ts` (`export const dynamic = "force-static"; export default function robots(): MetadataRoute.Robots`).
  - `app/sitemap.ts` (`export const dynamic = "force-static"; export default function sitemap(): MetadataRoute.Sitemap`).

- [ ] **Step 1: Buat gambar OG statis `public/og/og-default.png` (tepat `1200×630` PNG)**
  - Tulis template HTML/SVG lokal sementara di direktori scratch (`/data/user/0/com.agy/files/.gemini/antigravity-app/brain/6a2ef3ff-2a0a-45a7-921a-b5a94158ba74/scratch/og-render.html`) memakai palet resmi `rose` `DESIGN.md` (`#FDF7F5` canvas, `#FFFFFF` kertas surat, `#EEDBD6` garis tepi tonal, `#331D22` judul editorial serif, `#6E4B53` subjudul, `#A63A50` aksen segel amplop, `#C96A5B` ornamen halus):
    - Teks generik: label `"TEMU WAKTU GIFT"`, judul `"Hadiah digital personal dalam satu tautan"`, subjudul `"Ulang tahun · Anniversary · Ucapan hangat — siap dibuka dari layar ponsel"`.
    - Ornamen vektor amplop terbuka & pita sederhana (100% orisinal, 0 wajah/foto pribadi, 0 nama orang).
  - Render via `/data/user/0/com.agy/files/runtime/bin/chrome --headless=new --screenshot=/sdcard/temu_gift/public/og/og-default.png --window-size=1200,630 --force-device-scale-factor=1 --default-background-color=fdf7f5 file:///...`
  - Verifikasi header PNG (magic bytes `89 50 4E 47 0D 0A 1A 0A`, IHDR width === `1200`, height === `630`, ukuran file wajar `< 300 KB`).

- [ ] **Step 2: Buat `app/robots.ts` dan `app/sitemap.ts` kompatibel `output: 'export'`**
  - Keduanya wajib memuat `export const dynamic = "force-static";` sesuai `node_modules/next/dist/docs/01-app/02-guides/static-exports.md`.
  - `app/robots.ts`:
    ```ts
    import type { MetadataRoute } from "next";
    import { getPrivateDisallowPaths, getSiteUrl } from "@/lib/site-config";

    export const dynamic = "force-static";

    export default function robots(): MetadataRoute.Robots {
      const siteUrl = getSiteUrl();
      return {
        rules: {
          userAgent: "*",
          allow: "/",
          disallow: [...getPrivateDisallowPaths()],
        },
        sitemap: `${siteUrl}/sitemap.xml`,
      };
    }
    ```
  - `app/sitemap.ts`:
    ```ts
    import type { MetadataRoute } from "next";
    import { getMarketingSitemapPaths, getSiteUrl } from "@/lib/site-config";

    export const dynamic = "force-static";

    export default function sitemap(): MetadataRoute.Sitemap {
      const siteUrl = getSiteUrl();
      return getMarketingSitemapPaths().map((path) => ({
        url: path === "/" ? siteUrl : `${siteUrl}${path}`,
        changeFrequency: path === "/" ? "weekly" : "monthly",
        priority: path === "/" ? 1 : path.startsWith("/demo/") ? 0.8 : 0.4,
      }));
    }
    ```

- [ ] **Step 3: Perbarui metadata OG/Twitter generik di `app/layout.tsx`, `app/g/layout.tsx`, dan `app/demo/[templateId]/page.tsx`**
  - `app/layout.tsx`: tambahkan `metadataBase: new URL(getSiteUrl())`, `openGraph` (`type: "website"`, `locale: "id_ID"`, `siteName: "Temu Waktu Gift"`, `images: [{ url: OG_DEFAULT_IMAGE_PATH, width: 1200, height: 630, alt: "Temu Waktu Gift — Hadiah digital personal dalam satu tautan" }]`), `twitter` (`card: "summary_large_image"`, `images: [OG_DEFAULT_IMAGE_PATH]`).
  - `app/g/layout.tsx`: eksplisitkan `openGraph` & `twitter` generik (`title: "Temu Waktu Gift"`, `description: "Seseorang menyiapkan hadiah digital personal untukmu di Temu Waktu Gift."`, `images: [{ url: OG_DEFAULT_IMAGE_PATH, width: 1200, height: 630, alt: "Temu Waktu Gift" }]`) bersama `robots: { index: false, follow: false }`.
  - `app/demo/[templateId]/page.tsx`: tambahkan `openGraph` & `twitter` generik `/og/og-default.png` pada `generateMetadata` (tetap `robots: { index: true, follow: true }`).

- [ ] **Step 4: Perbarui `public/_headers` (CSP final Turnstile) & catat aset OG di `docs/ASSETS.md`**
  - Pada `public/_headers`:
    - Perbarui CSP:
      `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com;`
      `frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://challenges.cloudflare.com;`
    - Pertahankan seluruh header keamanan (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'`, `object-src 'none'`) dan blok `X-Robots-Tag: noindex, nofollow` untuk `/g`, `/g/*`, `/preview`, `/preview/*`, `/kelola`, `/kelola/*`, `/lacak`, `/lacak/*`, `/pesan`, `/pesan/*`.
  - Tambahkan bagian **4. Gambar Open Graph Statis (`public/og/`)** di `docs/ASSETS.md` mencatat `public/og/og-default.png` (`1200×630` PNG, aset orisinal internal).

- [ ] **Step 5: Tambah & jalankan tes Vitest di `tests/site-metadata.test.ts`**
  - Uji:
    - `robots()` mengembalikan `disallow` memuat `/g`, `/preview`, `/kelola`, `/lacak`, `/pesan` serta `sitemap` berakhir `/sitemap.xml`.
    - `sitemap()` mengembalikan tepat 6 URL marketing dan 0 URL mengandung `/g`, `/pesan`, `/kelola`, `/preview`, atau `/lacak`.
    - `public/og/og-default.png` ada, diawali 8-byte PNG signature, dan dimensi IHDR tepat `1200 × 630`.
  - Run: `npx vitest run tests/site-metadata.test.ts`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add public/og/og-default.png app/robots.ts app/sitemap.ts app/layout.tsx app/g/layout.tsx "app/demo/[templateId]/page.tsx" public/_headers docs/ASSETS.md tests/site-metadata.test.ts
  git commit -m "feat(seo,security): add static 1200x630 OG PNG, robots, sitemap, and final Turnstile CSP headers"
  ```

---

### Task 3: Navigasi Publik, Landing Page Penuh (`app/page.tsx`), & Halaman Legal Draf (`/syarat`, `/privasi`)

**Files:**
- Create: `components/marketing/PublicConfigContext.tsx`
- Create: `components/marketing/SiteHeader.tsx`
- Create: `components/marketing/SiteFooter.tsx`
- Create: `components/marketing/LandingPricingSection.tsx`
- Create: `components/marketing/LegalDocumentLayout.tsx`
- Modify: `app/page.tsx`
- Create: `app/syarat/page.tsx`
- Create: `app/privasi/page.tsx`
- Modify: `components/order/TermsSummaryModal.tsx`

**Interfaces:**
- Consumes: `giftApi.getPublicConfig()` (`lib/api`), `formatRupiah` (`lib/order-schema.ts`), `buildAdminSupportWhatsappUrl`, `formatActiveDurationLabel`, `LANDING_STEPS`, `PACKAGE_BENEFITS`, `LANDING_FAQS` (`lib/marketing.ts`), `getAvailableTemplates()` (`templates/index.ts`), `ThemeProvider` (`components/gift/ThemeProvider.tsx`).
- Produces:
  - `PublicConfigProvider` & `usePublicConfig(): { status: "loading" | "ready" | "error"; config: PublicConfigData | null; reload: () => void }`
  - `SiteHeader` (navigasi desktop + menu hamburger mobile `min-h-[44px]`, tutup via `Escape`, focus management, skip-to-content link `#konten-utama`)
  - `SiteFooter` (tautan `/syarat`, `/privasi`, `/lacak`, 3 demo, kontak WhatsApp admin dinamis dari `PublicConfigContext`)
  - `LandingPricingSection` (harga dinamis + skeleton + fallback ramah tanpa harga hardcoded)
  - Halaman penuh `/` (indexable), `/syarat` (Draf, indexable), `/privasi` (Draf, indexable).

- [ ] **Step 1: Buat `PublicConfigContext.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`, dan `LandingPricingSection.tsx`**
  - `PublicConfigContext.tsx`:
    - Panggil `giftApi.getPublicConfig()` sekali pada mount (dengan cleanup `cancelled`), simpan `status`, `config`, dan ekspos `reload()`.
  - `SiteHeader.tsx`:
    - Skip link `"Langsung ke konten utama"` (`sr-only focus:not-sr-only`).
    - Baris atas sticky ringan (`border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm`) dengan brand `"Temu Waktu Gift"` (`Link href="/"`), tautan desktop (`Cara Kerja`, `Template`, `Harga`, `FAQ`, `Lacak Order`), dan tombol CTA `"Buat Gift"` (`href="/#template"`).
    - Pada mobile (`md:hidden`): tombol hamburger `min-h-[44px] min-w-[44px]`, `aria-expanded={isOpen}`, `aria-controls={menuId}`, `aria-label="Buka menu navigasi"` / `"Tutup menu navigasi"`.
    - Listener `keydown` untuk `Escape` menutup menu dan memulihkan fokus ke tombol hamburger; klik tautan apa pun di dalam panel mobile langsung menutup menu.
  - `SiteFooter.tsx`:
    - Menjelaskan identitas payung: `"Temu Waktu Gift — lini hadiah digital personal dari Temu Waktu."`
    - Kolom tautan rapi: Template & Demo (`/demo/birthday-story`, `/demo/anniversary`, `/demo/greeting-lite`), Layanan (`/lacak`, `/syarat`, `/privasi`), dan Bantuan Admin (tombol/tautan WhatsApp `buildAdminSupportWhatsappUrl(config.adminWa)` bila valid; skeleton singkat saat `loading`; teks netral tanpa nomor palsu bila `adminWa` kosong atau gagal dimuat).
  - `LandingPricingSection.tsx`:
    - Menampilkan satu kartu permukaan tonal tunggal (`border border-[var(--border)] bg-[var(--surface)]`, tanpa nested cards!) untuk penawaran **Satu Paket**:
      - Saat `status === "loading"`: skeleton blok nominal dengan `aria-busy="true"` dan teks `sr-only` `"Memuat harga paket terbaru..."`.
      - Saat `status === "ready"` dan `config && config.priceIdr > 0`: tampilkan `formatRupiah(config.priceIdr)` ("Sekali bayar per tautan · Masa aktif {formatActiveDurationLabel(config.activeDays)} · Masa tenggang {config.graceDays} hari").
      - Saat `status === "error"` atau `priceIdr <= 0`: tampilkan pesan fallback ramah **tanpa menaruh angka harga permanen** (`"Harga paket terbaru belum sempat dimuat. Ketuk muat ulang atau pilih template untuk melihat nominal saat ini."`) + tombol `"Muat Ulang Harga"` (`min-h-[48px]`).
    - Daftar `PACKAGE_BENEFITS` + CTA `"Pilih Template Sekarang"` (`href="#template"`, `min-h-[48px]`).

- [ ] **Step 2: Bangun Landing Page penuh di `app/page.tsx`**
  - Export `metadata: Metadata` eksplisit dengan `robots: { index: true, follow: true }`, `title`, `description`, `openGraph`, dan `twitter` memakai `/og/og-default.png`.
  - Struktur bagian (di dalam `ThemeProvider` preset `rose` + `PublicConfigProvider` + `SiteHeader` + `<main id="konten-utama">` + `SiteFooter`):
    1. **Hero:** Eyebrow `"Temu Waktu Gift"`, judul `font-serif` hangat, penjelasan ringkas tentang pengalaman gift berbasis tautan yang dibuka dari WhatsApp tanpa akun, 2 tombol CTA (`"Pilih Template"` → `#template` dan `"Coba Demo"` → `/demo/birthday-story`), dan panel pratinjau visual memakai ilustrasi SVG fiktif lokal (`public/demo/birthday-cake.svg`, `public/demo/anniversary-hill.svg`, `public/demo/greeting-bouquet.svg` dengan `<img loading="eager" ...>` / `alt` deskriptif) — **0 klaim statistik/testimoni fiktif**.
    2. **Cara Kerja (`#cara-kerja`):** 3 langkah dari `LANDING_STEPS` dalam grid responsif 1→3 kolom yang bernapas.
    3. **Katalog 3 Template (`#template`):** Iterasi `getAvailableTemplates()` (`birthday-story`, `anniversary`, `greeting-lite`) menampilkan gambar pratinjau ilustrasi fiktif, tag karakter (mode langkah vs cerita gulir, kuota `maks. 12 foto` / `maks. 4 foto`), deskripsi, dan 2 tombol sejajar: **`"Lihat Demo"`** (`/demo/[id]`, `min-h-[48px]`) dan **`"Buat Sekarang"`** (`/pesan/[id]`, `min-h-[48px]`).
    4. **Harga Satu Paket (`#harga`):** `<LandingPricingSection />`.
    5. **FAQ Bahasa Indonesia (`#faq`):** Daftar `<details>`/`<summary>` aksesibel (`min-h-[44px]`, indikator chevron yang menghormati `prefers-reduced-motion`) dari `LANDING_FAQS`.

- [ ] **Step 3: Buat `LegalDocumentLayout.tsx`, `app/syarat/page.tsx`, & `app/privasi/page.tsx`**
  - `app/syarat/page.tsx`:
    - `metadata`: `title: "Syarat Layanan (Draf) — Temu Waktu Gift"`, `robots: { index: true, follow: true }`, `openGraph` & `twitter` generik.
    - Penanda **Draf** jelas di bagian atas (`role="note"`): *"Draf — Belum Ditinjau Ahli Hukum. Kerangka ini disusun dari dokumen produk Temu Waktu Gift dan bukan nasihat hukum hingga tinjauan final selesai."*
    - Seluruh poin `PRD.md` Lampiran A: kepemilikan & izin konten, konten terlarang (pelecehan, ancaman, konten dewasa, ujaran kebencian, foto orang lain tanpa izin), hak moderasi admin (tolak/tangguhkan/hapus permanen), masa aktif 1 tahun + masa tenggang 30 hari, kebijakan pengembalian dana (ditandai jelas sebagai draf finalisasi pemilik), batas tanggung jawab, dan cara melapor (tombol `"Laporkan"` di `/g` atau hubungi admin).
  - `app/privasi/page.tsx`:
    - `metadata`: `title: "Kebijakan Privasi (Draf) — Temu Waktu Gift"`, `robots: { index: true, follow: true }`, `openGraph` & `twitter` generik.
    - Penanda **Draf** jelas di bagian atas.
    - Seluruh poin `PRD.md` Lampiran A + keterbukaan teknis jujur:
      - Data yang dikumpulkan (nama & nomor WhatsApp pembeli, konten gift & foto, bukti pembayaran, penghitung dibuka tanpa analytics pihak ketiga di v1).
      - **Penyimpanan foto di Google Drive:** dijelaskan secara eksplisit dan jujur bahwa foto dilayani lewat tautan Google Drive ber-ID file acak yang panjang sehingga pemegang ID file dapat membukanya; untuk gift ber-password, ID file foto **baru dikirim ke browser setelah kata sandi diverifikasi dengan benar di server**.
      - **Bukti bayar privat:** disimpan terpisah di folder Google Drive yang tidak dibagikan ke publik dan hanya dapat diakses oleh admin.
      - Lama penyimpanan & penghapusan permanen nyata (draf 7 hari, masa aktif 1 tahun + masa tenggang 30 hari → hapus permanen file Drive & kosongkan data pribadi order).
      - Penyedia pihak ketiga (Cloudflare Pages, Cloudflare Turnstile opsional, Google Apps Script, Google Sheets, Google Drive).
      - Hak pembeli meminta penghapusan data lebih awal melalui admin + tautan silang ke `/syarat`.

- [ ] **Step 4: Tautkan `/syarat` dan `/privasi` dari `components/order/TermsSummaryModal.tsx`**
  - Di dalam `TermsSummaryModal.tsx` (tepat di bawah catatan draf, sebelum footer tombol `"Saya Mengerti"`), tambahkan tautan jelas ke `/syarat` (`"Baca Draf Syarat Layanan"`) dan `/privasi` (`"Baca Draf Kebijakan Privasi"`) dengan `target="_blank" rel="noopener noreferrer"` dan target sentuh `min-h-[44px]`.

- [ ] **Step 5: Verifikasi lint & typecheck**
  - Run: `npm run lint && npx tsc --noEmit` (melalui cache eksekusi Android `$HOME/.cache/temu_gift-exec`).
  - Expected: `0` error.

- [ ] **Step 6: Commit**
  ```bash
  git add components/marketing/ app/page.tsx app/syarat/page.tsx app/privasi/page.tsx components/order/TermsSummaryModal.tsx
  git commit -m "feat(marketing,legal): build full landing page, accessible mobile nav, and draft legal pages"
  ```

---

### Task 4: Halaman `404` Ramah (`app/not-found.tsx`) & Konsistensi Layar Status `/g`

**Files:**
- Create: `app/not-found.tsx`
- Modify: `app/g/page.tsx`

**Interfaces:**
- Consumes: `resolveTheme` (`lib/themes.ts`).
- Produces: `out/404.html` (dihasilkan otomatis oleh Next.js `output: 'export'` dari `app/not-found.tsx` sebagai pure Server Component).

- [ ] **Step 1: Buat `app/not-found.tsx` sebagai pure Server Component**
  - Ikuti `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md`: **JANGAN** gunakan `"use client"` atau komponen klien agar tidak menambah beban JS di setiap rute.
  - Export `metadata: Metadata`: `title: "Halaman Tidak Ditemukan — Temu Waktu Gift"`, `robots: { index: false, follow: false }`.
  - Suntikkan CSS variables preset `rose` (`resolveTheme({ presetId: "rose", motion: "calm" }).cssVars`) pada wrapper `<div style={...}>`, tampilkan ikon `Compass`/`Link2Off` dari `lucide-react`, judul `"Halaman tidak ditemukan"`, penjelasan singkat ramah dalam Bahasa Indonesia, dan 2 tautan aksesibel `min-h-[48px]`:
    - `<Link href="/">Kembali ke Beranda</Link>` (tombol primary `--primary`/`--on-primary`)
    - `<Link href="/lacak">Lacak Status Order</Link>` (tombol secondary dengan border `border-[var(--muted)]/70` untuk kontras `>= 3:1`).

- [ ] **Step 2: Selaraskan konsistensi layar status `expired`/`suspended`/`deleted`/`NOT_FOUND` pada `app/g/page.tsx`**
  - Periksa seluruh cabang `GiftStatusScreen` di `app/g/page.tsx`:
    - `EXPIRED`: judul `"Masa aktif gift telah berakhir"`, deskripsi informatif tanpa konten, tombol kembali ke `/` dan tautan `/lacak`.
    - `SUSPENDED`: judul `"Gift ini sedang ditangguhkan sementara"`, deskripsi informatif tanpa konten, tombol kembali ke `/`.
    - `NOT_FOUND` (termasuk order `deleted` atau belum aktif dari `evaluateGiftAccess`): perjelas deskripsi agar mencakup *"tautan mungkin salah ketik, belum diaktifkan admin, atau sudah dihapus setelah masa aktifnya berakhir"*, sediakan tombol `"Lihat Contoh Demo"` (`/demo/birthday-story`) dan `"Kembali ke Beranda"` (`/`).
    - Seragamkan tombol pada `GiftStatusScreen` ke `min-h-[48px]` dan border tombol sekunder ke `border-[var(--muted)]/70` agar memenuhi WCAG 1.4.11 (`>= 3:1`).

- [ ] **Step 3: Verifikasi lint & typecheck**
  - Run: `npm run lint && npx tsc --noEmit`
  - Expected: `0` error.

- [ ] **Step 4: Commit**
  ```bash
  git add app/not-found.tsx app/g/page.tsx
  git commit -m "feat(ui): add friendly server-rendered 404 page and harmonize /g status screens"
  ```

---

### Task 5: Penutupan `[MED-2]` — `TurnstileWidget`, Penundaan `createOrder` di `OrderWizardClient`, & Integrasi `ReportDialog`

**Files:**
- Create: `components/order/TurnstileWidget.tsx`
- Modify: `app/pesan/[templateId]/OrderWizardClient.tsx`
- Modify: `components/gift/ReportDialog.tsx`

**Interfaces:**
- Consumes: `TURNSTILE_SCRIPT_SRC`, `getTurnstileSiteKey`, `isTurnstileEnabled`, `canSubmitWithTurnstile` (`lib/turnstile.ts`); `bootstrapOrderWizardInitial`, `startNewOrderSession`, `createBrowserOrderDraftStorage` (`lib/order-bootstrap.ts`).
- Produces:
  - `TurnstileWidgetProps`: `{ siteKey?: string; theme?: "light" | "dark" | "auto"; resetKey?: number; onTokenChange: (token: string) => void; className?: string }`
  - `TurnstileWidget`: return `null` (0 script eksternal) bila site key kosong; merender widget resmi Cloudflare secara explicit bila site key terisi.

- [ ] **Step 1: Buat `components/order/TurnstileWidget.tsx`**
  - Deklarasikan tipe global `Window.turnstile` secara lokal (tanpa paket eksternal).
  - Buat loader singleton `loadTurnstileScript(): Promise<void>` yang hanya berjalan saat `resolvedSiteKey.length > 0` di dalam `useEffect`, mengecek apakah `window.turnstile` atau `<script src="${TURNSTILE_SCRIPT_SRC}">` sudah ada, lalu menyuntikkan `<script async defer src={TURNSTILE_SCRIPT_SRC}>`.
  - Jika `!isTurnstileEnabled(resolvedSiteKey)`: kembalikan `null` segera sebelum menjalankan `useEffect` pemuatan script.
  - Saat script siap, panggil `window.turnstile.render(containerRef.current, { sitekey: resolvedSiteKey, theme, callback: (tok) => onTokenChange(tok), "expired-callback": () => onTokenChange(""), "error-callback": () => { onTokenChange(""); setLoadError(...); } })`.
  - Pada perubahan `resetKey`, panggil `window.turnstile.reset(widgetId)` dan `onTokenChange("")`. Pada unmount, panggil `window.turnstile.remove(widgetId)`.
  - Bila script gagal dimuat (mis. offline / ad-blocker), tampilkan pesan ramah `role="alert"` + tombol `"Muat Ulang Verifikasi"` (`min-h-[44px]`).

- [ ] **Step 2: Refaktor `app/pesan/[templateId]/OrderWizardClient.tsx` untuk menunda `createOrder` (`[MED-2]`)**
  - Ganti logika bootstrap inline dengan `bootstrapOrderWizardInitial` & `startNewOrderSession` dari `lib/order-bootstrap.ts`.
  - Tambahkan fase `"awaiting_start"` pada `WizardPhase`:
    - Menampilkan kartu pembuka hangat: nama template, deskripsi, ringkasan kuota (`maks. {template.maxPhotos} foto`), harga dinamis (`config?.priceIdr ? formatRupiah(config.priceIdr) : "Nominal tampil saat konfigurasi dimuat"`), masa simpan draf (`config?.draftDays`), serta catatan `"Tanpa akun — draf Anda akan mendapat Tautan Kelola pribadi"`.
    - Jika `phase.notice` ada (mis. draf lama sudah kedaluwarsa), tampilkan banner `role="status"` yang ramah.
    - Field honeypot tersembunyi (`aria-hidden="true"`, `tabIndex={-1}`, `name="website"`).
    - `<TurnstileWidget onTokenChange={setStartTurnstileToken} resetKey={startTurnstileResetKey} />` (tidak merender apa pun & 0 script jika env kosong).
    - Pesan error pembuatan order (`role="alert"`) bila gagal (mis. `RATE_LIMITED` atau verifikasi belum selesai).
    - Tombol CTA utama **`"Mulai Susun Gift"`** (`min-h-[48px]`, `aria-busy={isCreatingDraft}`): **satu-satunya pemicu `startNewOrderSession` / `giftApi.createOrder`** untuk order baru!
  - Pada banner konfirmasi reset `"Mulai Draf Baru"` saat `isResumedDraft`:
    - Jika Turnstile aktif, tampilkan `<TurnstileWidget onTokenChange={setResetTurnstileToken} resetKey={resetTurnstileResetKey} />` di blok konfirmasi sebelum `"Ya, Buat Draf Baru"`, dan teruskan `turnstileToken` ke `startNewOrderSession`.
  - Pastikan tidak ada auto-`createOrder` pada `useEffect` mount maupun pada klik `"Coba Lagi"` saat error memuat draf.

- [ ] **Step 3: Integrasikan `TurnstileWidget` opsional di `components/gift/ReportDialog.tsx`**
  - Tambah state `turnstileToken` & `turnstileResetKey`; reset keduanya pada `handleOpen` dan setiap kali `giftApi.report` mengembalikan error.
  - Pada `handleSubmit`: cek `canSubmitWithTurnstile({ enabled: turnstileEnabled, token: turnstileToken })`; jika `!allowed`, tampilkan `errorMessage` dan hentikan submit.
  - Kirim `turnstileToken: turnstileToken || undefined` pada `giftApi.report(...)`.
  - Render `<TurnstileWidget theme={theme.preset.isDark ? "dark" : "light"} resetKey={turnstileResetKey} onTokenChange={...} />` di dalam body form (tidak merender apa pun jika `NEXT_PUBLIC_TURNSTILE_SITE_KEY` kosong).

- [ ] **Step 4: Jalankan seluruh tes frontend, lint, & typecheck**
  - Run: `npm run lint && npx tsc --noEmit && npm run test`
  - Expected: `0` error lint/typecheck, seluruh tes Vitest PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add components/order/TurnstileWidget.tsx "app/pesan/[templateId]/OrderWizardClient.tsx" components/gift/ReportDialog.tsx
  git commit -m "feat(security): defer createOrder until buyer interaction and add optional Turnstile widget (MED-2)"
  ```

---

### Task 6: Kualitas UI — `impeccable audit`, `harden`, & `polish`

**Files:**
- Modify (berdasarkan temuan audit/harden/polish): `app/page.tsx`, `components/marketing/*`, `app/syarat/page.tsx`, `app/privasi/page.tsx`, `app/not-found.tsx`, `app/g/page.tsx`, `app/pesan/[templateId]/OrderWizardClient.tsx`, `components/gift/ReportDialog.tsx`

- [ ] **Step 1: Baca skill `impeccable` (`SKILL.md` dan panduan `audit`, `harden`, `polish`)**
  - Path: `/data/user/0/com.agy/files/.gemini/config/plugins/impeccable/skills/impeccable/SKILL.md`
  - Pastikan seluruh penyesuaian mematuhi `DESIGN.md` & 5 preset `docs/TEMPLATES.md` §4, 0 CDN font/CSS, dan 0 fitur di luar v1.

- [ ] **Step 2: Jalankan `impeccable audit` & `impeccable harden` pada target Fase 5**
  - Periksa secara sistematis:
    - Kontras teks/border WCAG AA pada seluruh halaman marketing, legal, 404, layar status `/g`, layar pembuka `OrderWizardClient`, dan `ReportDialog` (termasuk preset gelap `midnight-gold` di `/g`).
    - Target sentuh minimal `44×44px` (`48px` untuk CTA utama), responsif viewport `360px` tanpa horizontal overflow, keyboard navigation (`Escape`, `Tab`, `focus-visible`), `aria-live`/`role="alert"`, dan `prefers-reduced-motion`.
    - Keadaan edge-case: API `getPublicConfig` lambat/gagal, `adminWa` kosong, teks panjang di HP `360px`, Turnstile gagal memuat, dan `ReportDialog` pada layar pendek.

- [ ] **Step 3: Terapkan perbaikan & jalankan `impeccable polish` akhir**
  - Rapikan ritme spasi, tipografi editorial (`font-serif` + `font-sans`), hierarki visual, dan konsistensi salinan Bahasa Indonesia (`CONTEXT.md`).
  - Jalankan `npm run lint && npx tsc --noEmit && npm run test`.

- [ ] **Step 4: Commit**
  ```bash
  git add -A
  git commit -m "polish(ui): apply impeccable audit, harden, and polish across release surfaces"
  ```

---

### Task 7: Verifikasi Ketat, Analisis Bundel & GSAP, Uji Beban Apps Script (30–50 Konkurensi), & Verifikasi Sanitasi (§D)

**Files:**
- Read-only inspection + skrip sementara uji beban di scratch dir (BUKAN di repo).

- [ ] **Step 1: Jalankan gerbang verifikasi lengkap (`verification-before-completion`)**
  - Apps Script (`$HOME/.cache/temu_gift-exec/apps-script`):
    - `npm run test` → Expected: 19 file / 347 tes PASS.
    - `npm run typecheck` → Expected: 0 error.
    - `npm run build` → Expected: `dist/Code.js` + `dist/appsscript.json` sukses.
  - Frontend (`$HOME/.cache/temu_gift-exec`):
    - `npm run lint` → Expected: 0 error.
    - `npx tsc --noEmit` → Expected: 0 error.
    - `npm run test` → Expected: seluruh tes PASS (16 file).
    - `NEXT_TEST_WASM_DIR="$HOME/.cache/temu_gift-exec/node_modules/@next/swc-wasm-nodejs" npx next build --webpack`
      - Expected: seluruh rute statis sukses termasuk `/`, `/404.html`, `/syarat`, `/privasi`, `/robots.txt`, `/sitemap.xml`, `/demo/*`, `/pesan/*`, `/g`, `/preview`, `/kelola`, `/lacak`.

- [ ] **Step 2: Inspeksi hasil `out/` (ukuran bundel, isolasi GSAP, metadata robots/OG, 0 CDN, 0 rahasia)**
  - Verifikasi keberadaan berkas `out/robots.txt`, `out/sitemap.xml`, `out/404.html`, `out/syarat.html`, `out/privasi.html`, `out/og/og-default.png`.
  - Verifikasi `out/robots.txt` memblokir rute privat dan menunjuk `/sitemap.xml`; `out/sitemap.xml` hanya berisi 6 rute marketing publik.
  - Verifikasi `out/index.html`, `out/syarat.html`, `out/privasi.html`, `out/demo/*.html` memuat `index, follow` dan `og:image` berakhir `/og/og-default.png`; `out/g.html`, `out/pesan/*.html`, `out/kelola.html`, `out/preview.html`, `out/lacak.html` memuat `noindex, nofollow`.
  - Verifikasi isolasi chunk GSAP: 0 kemunculan chunk GSAP pada `out/index.html`, `out/404.html`, `out/syarat.html`, `out/privasi.html`, `out/demo/{birthday-story,greeting-lite}.html`, `out/pesan/{birthday-story,greeting-lite}.html`.
  - Ukur ukuran bundel chunk JS di `out/_next/static/chunks/` dan total ukuran berkas `out/`.
  - Pastikan 0 Google Fonts CDN, 0 `dangerouslySetInnerHTML`, 0 rahasia (`ADMIN_SECRET`, `HMAC_SECRET`, `TURNSTILE_SECRET`, `SPIKE_SECRET`) di `out/`.

- [ ] **Step 3: Jalankan Uji Beban Apps Script (30 & 50 panggilan `getGift` bersamaan ke `@11`)**
  - Buat skrip sementara di scratch dir (di luar repo) yang menjalankan 2 skenario konkurensi ke URL Web App `@11` (`https://script.google.com/macros/s/AKfycbwDRdAlGgAmqfkFzDdbgUNAv2mrw-nYg3nU0wDeHciFQdciADtZejxcteCdoCMWbMIa/exec`):
    - Skenario A: **30** permintaan `POST { action: "getGift", slug: "demo-sari-bimo" }` bersamaan (`Promise.all`).
    - Jeda singkat 5 detik.
    - Skenario B: **50** permintaan `POST getGift` bersamaan (campuran `demo-sari-bimo` dan `demo-sari-kunci`).
  - Catat hasil mentah secara jujur:
    - Jumlah sukses (`ok: true`), jumlah gagal (`ok: false` / HTTP error / JSON parse error / `429` / error kuota GAS).
    - Distribusi kode status HTTP & pesan error jika ada.
    - Latensi min, p50, p95, max (ms) untuk tiap skenario.

- [ ] **Step 4: Jalankan Verifikasi Sanitasi Penuh (`docs/ANTIGRAVITY_PROMPTS.md` §D)**
  - Periksa seluruh repo termasuk `docs/`, `public/`, kode sumber, dan riwayat git (`git log --stat` & pencarian string pada tracked files + git history):
    - 0 nama/panggilan orang sungguhan (hanya nama fiktif demo: Sari, Bimo, Rani, Dito, Nadia, Fajar).
    - 0 foto/lagu pribadi nyata (semua aset di `public/demo/`, `public/music/`, `public/og/` tercatat di `docs/ASSETS.md`).
    - 0 aset karakter pihak lain.
    - 0 URL repo lama (`birthday-gift` / `anniversary-surprise` URL git/GitHub eksternal).
    - 0 rahasia tercommit (`HMAC_SECRET=`, `ADMIN_SECRET=`, `TURNSTILE_SECRET=`, `SPIKE_SECRET=`, kunci pribadi, `.env.local`, `.clasprc.json`).

---

### Task 8: Code Review, Tinjauan Arsitektur Akhir, `DECISIONS.md`, Branch Finishing, & Handoff `fase-5.md`

**Files:**
- Modify: `docs/DECISIONS.md`
- Create: `docs/handoff/fase-5.md`

- [ ] **Step 1: Jalankan `requesting-code-review` & tangani temuan dengan `receiving-code-review`**
  - Tinjau seluruh diff `master..HEAD` cabang `fase-5`.
  - Verifikasi teknis setiap temuan, perbaiki seluruh temuan Critical/Important (dan Minor yang bernilai tinggi), lalu jalankan ulang gerbang verifikasi lengkap setelah perbaikan.

- [ ] **Step 2: Jalankan `improve-codebase-architecture` (tinjauan terakhir pra-rilis)**
  - Baca `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/improve-codebase-architecture/SKILL.md`.
  - Fokus pada risiko rilis & kebersihan kode lintas codebase **tanpa melakukan refactor berisiko**. Catat ringkasan temuan & rekomendasi pasca-rilis di `docs/DECISIONS.md` / `docs/handoff/fase-5.md`.

- [ ] **Step 3: Catat keputusan Fase 5, penyesuaian CSP Turnstile, hasil uji beban, & hasil sanitasi di `docs/DECISIONS.md`**
  - Tambahkan bagian `## Fase 5 — Keputusan Teknis, Uji Beban, & Sanitasi Pra-Rilis` di `docs/DECISIONS.md`:
    - Penutupan `[MED-2]` (penundaan `createOrder` ke klik eksplisit + Turnstile opsional).
    - Penyesuaian resmi CSP `public/_headers` (`script-src` & `frame-src` untuk `https://challenges.cloudflare.com`) beserta catatan kepatuhan nol-script saat key kosong.
    - Strategi metadata statis (`robots.ts`/`sitemap.ts` `force-static`, pure Server Component `not-found.tsx`, `public/og/og-default.png` `1200×630`).
    - Tabel hasil **Uji Beban Apps Script** (30 & 50 konkurensi, metrik sukses/gagal, p50/p95, evaluasi batas 30 eksekusi simultan GAS).
    - Ringkasan hasil **Verifikasi Sanitasi (§D)** dan **Tinjauan Arsitektur Akhir**.

- [ ] **Step 4: Tulis `docs/handoff/fase-5.md` (skill `handoff`) dengan Checklist Go/No-Go Rilis**
  - Baca `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md`.
  - Susun `docs/handoff/fase-5.md` mencakup: ringkasan capaian, daftar commit, hasil seluruh gerbang verifikasi, hasil uji beban & sanitasi, hal yang belum bisa diuji otomatis (uji manual iOS Safari / WhatsApp in-app browser, konsultasi ahli hukum, pengisian `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET`, verifikasi ToS Cloudflare komersial, 2FA akun Google, harga final & QRIS), serta **Checklist Go/No-Go Rilis** (`docs/ANTIGRAVITY_PROMPTS.md` §C Fase 5) dengan status jujur per item.

- [ ] **Step 5: Commit dokumentasi akhir & tampilkan opsi `finishing-a-development-branch`**
  ```bash
  git add docs/DECISIONS.md docs/handoff/fase-5.md
  git commit -m "docs(fase-5): record release decisions, load test, sanitization, and handoff"
  ```
  - Jalankan `finishing-a-development-branch`: sajikan opsi integrasi branch kepada pengguna **tanpa** melakukan merge/push sendiri.
