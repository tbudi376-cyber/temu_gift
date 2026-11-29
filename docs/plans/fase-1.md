# Rencana Implementasi Fase 1 — Fondasi + Template Birthday Story

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:subagent-driven-development` (disarankan bila subagent tersedia) atau `superpowers:executing-plans` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk semua logika murni di `apps-script/src/core/` dan skema `zod` + logika murni frontend (`lib/embed.ts`, `lib/themes.ts`, `templates/birthday-story/schema.ts`), WAJIB memakai `superpowers:test-driven-development` (tes merah dulu → implementasi minimal → tes hijau). Untuk UI/visual, gunakan verifikasi manual + `impeccable` (`critique` → `audit` → `polish` → `document`). Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Membangun fondasi backend Apps Script Fase 1 (logika murni teruji TDD + action `ping`, `getPublicConfig`, `getGift`, `unlock`, `view` tanpa endpoint spike), fondasi frontend (`TemplateDefinition`, `SceneRunner`, `ThemeProvider` 5 preset WCAG AA + 3 gaya gerak + 3 font lokal `next/font/google`, `MusicPlayer`), template penuh `birthday-story` ber-`demoContent` 100% fiktif, serta halaman `/g` dan `/demo/[templateId]` dengan jaminan keamanan bahwa gift ber-password tidak membocorkan konten maupun ID file foto sebelum `unlock`.

**Architecture:** Logika bisnis Apps Script ditulis sebagai fungsi murni bebas-Node/bebas-GAS di `apps-script/src/core/` (termasuk implementasi SHA-256/HMAC-SHA256 murni, parser URL tanpa `new URL()` karena keterbatasan runtime GAS V8, mesin status, generator kode, rate limiter berbasis antarmuka `CacheStore`, validator `gift.json`, dan handler action berbasis dependency injection) sehingga seluruh alur termasuk isolasi gift terkunci dapat diuji 100% oleh Vitest sekaligus dibundel `esbuild` ke `dist/Code.js`. Di sisi frontend Next.js 16 static export (`output: 'export'`, `trailingSlash: false`), `ThemeProvider` menyuntikkan token CSS 5 preset resmi ke `SceneRunner` yang merender scene berurutan dengan `AnimatePresence` dan menghormati `prefers-reduced-motion`, sementara `/g` menutupi jeda cold start 2–3,5 detik dengan layar pembuka bertema dan memuat seluruh data gift dalam satu panggilan `getGift`.

**Tech Stack:** Next.js 16.4.6 (`output: 'export'`, `trailingSlash: false`), React 19, TypeScript 5.9, Tailwind CSS v4, Zod v4, Framer Motion 14, `canvas-confetti`, `lucide-react`, `next/font/google` (`Plus_Jakarta_Sans`, `Playfair_Display`, `Caveat`), Vitest (backend & frontend), Google Apps Script V8 (`clasp` 3.4.1 + `esbuild`).

**Spec:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-0.md`, `docs/ARCHITECTURE.md` (§4, §5, §6, §9, §10), `docs/TEMPLATES.md` (§1, §4, §5, §6), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 1), `docs/SKILLS_WORKFLOW.md` (§3).

---

## Global Constraints

- **Lingkup ketat Fase 1 SAJA:** JANGAN membuat form order (`/pesan`), upload foto, `/kelola`, `/preview`, `/lacak` fungsional, menu admin Sheet, cron, template `anniversary`, template `greeting-lite`, atau memuat GSAP.
- **Static export Next.js 16:** `output: 'export'`, `trailingSlash: false`, `images: { unoptimized: true }`. Tidak ada Route Handler, Server Action, middleware, `next/image` optimizer, atau OG dinamis. `params` pada `app/demo/[templateId]/page.tsx` berbentuk `Promise<{ templateId: string }>` sesuai dokumentasi lokal `node_modules/next/dist/docs/`.
- **Bahasa & istilah domain:** Semua teks UI dalam Bahasa Indonesia santai tapi sopan, mengikuti `CONTEXT.md` (**Pembeli**, **Penerima**, **Admin**, **Gift**, **Template**, **Scene**, **Tema**, **Paket**, **Order**, **Kode Order**, **Tautan Kelola**, **Preview**, **Unlock Token**, **Masa Aktif**, **Masa Tenggang**).
- **Keamanan endpoint publik Apps Script:**
  - Validasi semua input, token, dan status di server. Jangan menaruh rahasia di frontend.
  - **DILARANG keras** memakai fallback hardcoded secret untuk `HMAC_SECRET` — wajib membaca `PropertiesService.getScriptProperties().getProperty("HMAC_SECRET")`, kembalikan error `INTERNAL` bila belum diatur atau terlalu pendek (`< 16` karakter).
  - Gift ber-password yang belum ter-unlock: `getGift` **HANYA** mengembalikan `{ locked: true, publicId, templateId, theme, hint }` — **TANPA** `content`, `content_json`, `photos`, `photoUrls`, atau ID file Drive, dan **TANPA** membaca tab `Assets`.
  - Perbandingan token & hash password WAJIB waktu-konstan (`timingSafeEqual` dari `apps-script/src/core/crypto.ts`).
  - Semua penulisan ke Google Sheets dibungkus `LockService.getScriptLock()` (`tryLock`); baca/tulis dalam batch (`getValues`/`setValues`).
  - Penanganan baris lama pada Sheet uji `Gifts`/`Templates`: pembacaan defensif (abaikan baris korup/tanpa order aktif), tanpa menghapus/merusak data lama.
- **Keterbatasan runtime GAS V8:** Di `apps-script/src/core/`, JANGAN menggunakan `node:crypto`, `Buffer`, `crypto.getRandomValues`, atau konstruktor global `new URL()` (tidak tersedia di GAS V8).
- **Kualitas UI, Aksesibilitas & Aset:**
  - Tidak ada `dangerouslySetInnerHTML`, tidak ada script/CSS/font dari CDN.
  - Font hanya lewat `next/font/google` (maksimal 3 keluarga huruf: `Plus_Jakarta_Sans`, `Playfair_Display`, `Caveat`), 0 permintaan eksternal di `out/`.
  - Palet mengikuti 5 preset resmi `docs/TEMPLATES.md` §4 (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`); kontras semua pasangan teks/tombol wajib WCAG AA `>= 4,5:1` (terbukti lewat tes matematis Vitest).
  - Target sentuh `>= 44×44px`, font body HP `>= 16px`, huruf script hanya untuk judul pendek/tanda tangan/caption polaroid `>= 20px`.
  - Atribut `alt` foto bersumber dari `caption` (fallback netral bila kosong).
  - Hormati `prefers-reduced-motion`; audio hanya mulai setelah interaksi ketukan pertama pengguna.
  - 100% konten demo FIKTIF (Sari & Bimo), ilustrasi SVG orisinal lokal di `public/demo/`, tercatat di `docs/ASSETS.md`; zero data pribadi nyata (verifikasi `grep` & `git log --stat`).
- **Catatan lingkungan Android lokal (FUSE `noexec`):** Untuk menjalankan `npm run lint`, `npx tsc --noEmit`, `npm run test`, dan `npm run build` di perangkat Android lokal, gunakan cache f2fs `$HOME/.cache/temu_gift-exec` (dengan `@next/swc-wasm-nodejs@16.4.6 --no-save`, `--webpack`, `NEXT_TEST_WASM_DIR`) seperti catatan Fase 0 di `docs/DECISIONS.md`. Di desktop/Cloudflare Pages CI, jalankan perintah `npm` standar.
- **Pemetaan skill:** Tidak memakai paket `antislop` dan tidak memakai `tdd` mattpocock.

---

## Peta Struktur File Fase 1

| File | Aksi | Tanggung Jawab |
|---|---|---|
| `apps-script/src/core/crypto.ts` | Modify | Tambah UTF-8, base64url, hex, SHA-256, dan HMAC-SHA256 murni bebas-Node di samping `timingSafeEqual` |
| `apps-script/src/core/status.ts` | Create | `ORDER_STATUSES`, `canTransition(from, to)`, `getAllowedTransitions`, `evaluateGiftAccess` |
| `apps-script/src/core/codes.ts` | Create | Generator `order_code` (`TW-` + 8 karakter alfabet tanpa karakter ambigu), `public_id`, token/salt acak dengan injeksi `randomBytes` |
| `apps-script/src/core/tokens.ts` | Create | `hashManageToken`/`verifyManageToken`, `createUnlockToken`/`verifyUnlockToken` (`{pid, exp}` 12 jam), `hashGiftPassword`/`verifyGiftPassword` (`HMAC-SHA256(HMAC_SECRET, salt + password)`) |
| `apps-script/src/core/embed.ts` | Create | Parser URL murni (tanpa `new URL()`), whitelist host Spotify/YouTube, konversi ke URL embed resmi |
| `apps-script/src/core/ratelimit.ts` | Create | Antarmuka `CacheStore`, `checkAndConsumeRateLimit` (per objek/global), `checkAndMarkViewDedupe` (30 menit), konstanta TTL |
| `apps-script/src/core/gift-validation.ts` | Create | Validasi murni `gift.json` untuk `birthday-story` (`TEMPLATES.md` §1 & `ARCHITECTURE.md` §9) dan `theme_json` (5 preset, 3 gaya gerak) |
| `apps-script/src/core/envelope.ts` | Modify | Hapus validator `spike_upload` Fase 0; pertahankan amplop `{ok, data \| error}` dan `parseJsonBody` |
| `apps-script/src/core/handlers.ts` | Create | Logika handler murni (`handleGetPublicConfig`, `handleGetGift`, `handleUnlock`, `handleView`) dengan DI `GiftRepository` & `CacheStore` agar dapat diuji end-to-end di Vitest |
| `apps-script/src/auth.ts` | Create | `getHmacSecret()` (wajib dari Script Properties, tanpa fallback), `gasRandomBytes()` berbasis `Utilities.getUuid()` + SHA-256 |
| `apps-script/src/sheets.ts` | Modify | Hapus `measureSheetReadForSpike`; tambah pembacaan batch (`Settings`, `Templates`, `Music`, `Gifts`, `Orders`, `Assets`), `incrementGiftViewCount` ber-`LockService`, serta helper idempoten `seedDemoBirthdayStoryGifts()` |
| `apps-script/src/drive.ts` | Modify | Bersihkan seluruh fungsi spike (`saveSpikePhoto`, `cleanupSpikeFiles`, folder `_spike`); sisakan `getOrCreateRootFolder()` bersih |
| `apps-script/src/Code.ts` & `apps-script/build.mjs` | Modify | Router `ping`, `getPublicConfig`, `getGift`, `unlock`, `view`; hapus `spike_*` dan `verifySpikeKey`; ekspor `seedDemoBirthdayStoryGifts` |
| `apps-script/tests/*.test.ts` | Create/Modify | Unit & integration test Vitest untuk `crypto`, `status`, `codes`, `tokens`, `embed`, `ratelimit`, `gift-validation`, `envelope`, `handlers` (termasuk tes eksplisit anti-kebocoran gift terkunci) |
| `package.json` & `vitest.config.ts` | Modify/Create | Tambah `vitest` di `devDependencies` dan skrip `"test": "vitest run"` untuk menguji skema `zod` + utilitas murni frontend |
| `lib/embed.ts` | Create | Validasi & konversi `embedUrl` frontend (identik dengan aturan server) |
| `lib/themes.ts` | Create | 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dengan 6 token CSS + `--on-primary`/`--border`, 3 gaya gerak (`calm`, `playful`, `cinematic`), resolver & helper kontras WCAG AA |
| `lib/api/types.ts` & `lib/api/gas.ts` | Modify | Kontrak Fase 1 (`ping`, `getPublicConfig`, `getGift`, `unlock`, `view`); hapus metode & tipe `spike_*` |
| `app/layout.tsx` & `app/globals.css` | Modify | Muat 3 font lokal `next/font/google` (`Plus_Jakarta_Sans`, `Playfair_Display`, `Caveat`), metadata Temu Waktu Gift, token font Tailwind v4 |
| `templates/types.ts` & `templates/index.ts` | Create | Kontrak `TemplateDefinition`, `SceneDefinition`, `SceneProps`, dan registry template (`birthday-story`) |
| `components/gift/ThemeProvider.tsx` | Create | Provider konteks tema & injeksi variabel CSS per preset + atribut `data-theme`/`data-motion` |
| `components/gift/SceneRunner.tsx` | Create | Orkestrator urutan scene tetap, `onNext`, `AnimatePresence`, skip scene `enabled: false`, hormati `prefers-reduced-motion`, pemicu `onFirstSceneStart` |
| `components/gift/MusicPlayer.tsx` | Create | Pemutar musik mode `none`, `library`, dan `embed` tervalidasi; hanya mulai setelah ketukan pengguna |
| `templates/birthday-story/schema.ts` | Create | Skema `zod` v4 untuk `birthday-story` (`contentSchema`) + tipe `BirthdayStoryContent` |
| `templates/birthday-story/demo.ts` & `public/demo/*.svg` | Create | `demoContent` 100% fiktif (Sari & Bimo) + 3 ilustrasi SVG orisinal lokal (`birthday-cake.svg`, `birthday-picnic.svg`, `birthday-sparkler.svg`) |
| `templates/birthday-story/scenes/*.tsx` & `index.ts` | Create | Scene `UnlockScene`, `IntroScene`, `QuizScene`, `LetterScene`, `FinaleScene` + definisi template `birthdayStoryTemplate` |
| `app/g/page.tsx` & `app/g/layout.tsx` | Modify/Create | Halaman klien `/g` membaca slug dari pathname, layar pembuka/loading bertema, `sessionStorage` `unlockToken`, satu panggilan `getGift`, panggilan `view` terdeduplikasi 30 menit, layar status `EXPIRED`/`SUSPENDED`/`NOT_FOUND`, `noindex` |
| `app/demo/[templateId]/page.tsx` & `DemoPlayerClient.tsx` | Create | Halaman statis `generateStaticParams` untuk `birthday-story` + toolbar switcher 5 tema, 3 gerak, & pratinjau layar kunci |
| `app/page.tsx` | Modify | Ganti panel uji spike Fase 0 dengan placeholder minimal Fase 1 yang menautkan ke `/demo/birthday-story` |
| `tests/*.test.ts` | Create | Tes Vitest frontend untuk `lib/embed.ts`, `lib/themes.ts` (rasio kontras WCAG AA `>= 4,5:1`), dan `templates/birthday-story/schema.ts` (Zod + `demoContent`) |
| `docs/ASSETS.md` | Create | Catatan lisensi & sumber aset baru (font lokal `next/font`, ilustrasi SVG orisinal `public/demo/`) sesuai `TEMPLATES.md` §6 #7 |
| `DESIGN.md`, `docs/DECISIONS.md`, `docs/handoff/fase-1.md` | Modify/Create | Pembekuan token via `impeccable document`, keputusan teknis Fase 1, dan handoff Fase 1 |

---

## Ringkasan Token 5 Preset Tema Terverifikasi WCAG AA (`>= 4,5:1`)

Setiap preset memetakan 6 token wajib (`--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--accent`) ditambah `--on-primary` (warna teks di atas `--primary`) dan `--border` (garis tepi tonal halus):

| Preset | Gerak Default | `--bg` | `--surface` | `--text` | `--muted` | `--primary` | `--on-primary` | `--accent` | `--border` | Rasio Kontras Minimum (terukur) |
|---|---|---|---|---|---|---|---|---|---|---|
| `rose` | `calm` | `#FDF7F5` | `#FFFFFF` | `#331D22` | `#6E4B53` | `#A63A50` | `#FFFFFF` | `#C96A5B` | `#EEDBD6` | `text/bg 14.78`, `muted/bg 7.09`, `onPrim/prim 6.28`, `prim/bg 5.92` |
| `midnight-gold` | `cinematic` | `#12131A` | `#1B1D27` | `#F6EFE2` | `#B9B2A3` | `#D9A84E` | `#14120D` | `#E7C47A` | `#2F3242` | `text/bg 16.20`, `muted/surf 7.96`, `onPrim/prim 8.61`, `prim/surf 7.72` |
| `sage` | `calm` | `#F4F7F2` | `#FFFFFF` | `#1F2E24` | `#4B6152` | `#356348` | `#FFFFFF` | `#7B9E6B` | `#D9E3D6` | `text/bg 13.18`, `muted/bg 6.21`, `onPrim/prim 6.93`, `prim/bg 6.41` |
| `sunset` | `playful` | `#FFF7F0` | `#FFFFFF` | `#362018` | `#754C3F` | `#B8472A` | `#FFFFFF` | `#D97B48` | `#F2DDD0` | `text/bg 14.39`, `muted/bg 6.92`, `onPrim/prim 5.29`, `prim/bg 4.99` |
| `ocean` | `playful` | `#F3F8FB` | `#FFFFFF` | `#152B3B` | `#436178` | `#1E5F8A` | `#FFFFFF` | `#3B8EA5` | `#D3E3EE` | `text/bg 13.63`, `muted/bg 6.10`, `onPrim/prim 6.86`, `prim/bg 6.42` |

Tipografi lokal via `next/font/google` (3 keluarga huruf, 0 CDN):
- Sans modern (`--font-sans`): `Plus_Jakarta_Sans` (body HP `>= 16px`, UI, tombol, kuis).
- Serif elegan (`--font-serif`): `Playfair_Display` (judul display, judul scene, pembuka surat).
- Script romantis (`--font-script`): `Caveat` (HANYA untuk tanda tangan surat & caption polaroid, minimal `22px`, tidak pernah untuk paragraf panjang/error/opsi kuis).

---

## Rincian Tugas (Task-by-Task)

### Task 1: Kriptografi Murni di `apps-script/src/core/crypto.ts` (TDD)

**Files:**
- Modify: `apps-script/src/core/crypto.ts`
- Modify: `apps-script/tests/crypto.test.ts`

**Interfaces:**
- Consumes: `timingSafeEqual(a: string, b: string): boolean` (sudah ada).
- Produces:
  - `utf8ToBytes(str: string): Uint8Array`
  - `bytesToUtf8(bytes: Uint8Array): string`
  - `bytesToHex(bytes: Uint8Array): string`
  - `bytesToBase64Url(bytes: Uint8Array): string`
  - `base64UrlToBytes(input: string): Uint8Array | null`
  - `sha256(data: Uint8Array): Uint8Array`
  - `hmacSha256(secret: string, message: string): Uint8Array`
  - `hmacSha256Hex(secret: string, message: string): string`
  - `hmacSha256Base64Url(secret: string, message: string): string`

- [ ] **Step 1: Tulis tes gagal (RED) di `apps-script/tests/crypto.test.ts`**
  Tambahkan suite yang membandingkan `sha256`, `hmacSha256Hex`, dan `hmacSha256Base64Url` murni terhadap `node:crypto` (`createHash("sha256")`, `createHmac("sha256", ...)`) untuk:
  - string kosong, ASCII pendek, teks UTF-8 Indonesia + emoji (`"Selamat ulang tahun 🎉"`),
  - key lebih panjang dari block size 64 byte (`"k".repeat(90)`),
  - round-trip `bytesToBase64Url` / `base64UrlToBytes` (termasuk input rusak mengembalikan `null`).
- [ ] **Step 2: Jalankan Vitest dan pastikan tes baru GAGAL**
  Run (di `apps-script/`): `npm run test`
  Expected: FAIL karena fungsi baru belum diekspor dari `src/core/crypto.ts`.
- [ ] **Step 3: Implementasi minimal fungsi murni di `apps-script/src/core/crypto.ts`**
  Implementasikan UTF-8 encoder/decoder manual (tanpa `TextEncoder`/`Buffer`), base64url encoder/decoder manual, SHA-256 FIPS 180-4, dan HMAC-SHA256 RFC 2104 (pad/hash key `> 64` byte, `ipad 0x36`, `opad 0x5c`). Pertahankan `timingSafeEqual`.
- [ ] **Step 4: Jalankan Vitest dan pastikan semua tes HIJAU**
  Run: `npm run test` dan `npm run typecheck`
  Expected: PASS 100% tanpa error tipe.
- [ ] **Step 5: Commit**
  `git add apps-script/src/core/crypto.ts apps-script/tests/crypto.test.ts && git commit -m "feat(apps-script): tambah SHA-256, HMAC-SHA256, dan base64url murni"`

---

### Task 2: Mesin Status (`core/status.ts`) & Generator Kode (`core/codes.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/status.ts`
- Create: `apps-script/src/core/codes.ts`
- Create: `apps-script/tests/status.test.ts`
- Create: `apps-script/tests/codes.test.ts`

**Interfaces:**
- Produces (`core/status.ts`):
  - `OrderStatus = "draft" | "awaiting_payment" | "in_review" | "active" | "expired" | "rejected" | "deleted"`
  - `ORDER_STATUSES: readonly OrderStatus[]`
  - `isOrderStatus(v: unknown): v is OrderStatus`
  - `canTransition(from: OrderStatus, to: OrderStatus): boolean`
  - `getAllowedTransitions(from: OrderStatus): readonly OrderStatus[]`
  - `GiftAccessDecision = { allowed: true } | { allowed: false; code: "NOT_FOUND" | "EXPIRED" | "SUSPENDED"; message: string }`
  - `evaluateGiftAccess(input: { orderStatus: string; isSuspended: boolean; expiresAt: string; nowMs?: number }): GiftAccessDecision`
- Produces (`core/codes.ts`):
  - `RandomBytesFn = (length: number) => Uint8Array`
  - `ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"` (31 karakter tanpa `0, O, 1, I, L`)
  - `PUBLIC_ID_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"` (31 karakter huruf kecil tanpa karakter ambigu)
  - `generateOrderCode(randomBytes: RandomBytesFn): string` (`TW-XXXXXXXX`)
  - `generatePublicId(randomBytes: RandomBytesFn, length?: number): string` (default 12 karakter)
  - `generateRandomToken(randomBytes: RandomBytesFn, byteLength?: number): string` (default 32 byte → base64url)
  - `isValidOrderCode(code: string): boolean`
  - `isValidPublicId(pid: string): boolean`

- [ ] **Step 1: Tulis tes gagal (RED) untuk `status.test.ts` dan `codes.test.ts`**
  - `status.test.ts`: uji seluruh tabel transisi sah `ARCHITECTURE.md` §5 (`draft→awaiting_payment`, `awaiting_payment→in_review`, `in_review→active`, `in_review→rejected`, `rejected→awaiting_payment`, `active→expired`, `expired→active`, semua status non-`deleted` → `deleted`), tolak transisi lompat (`draft→active`, `awaiting_payment→active`, `active→draft`, `deleted→active`, `deleted→deleted`, self-transition), dan uji `evaluateGiftAccess` (`active` valid, `active` tapi `expiresAt` lewat → `EXPIRED`, `expired` → `EXPIRED`, `isSuspended: true` → `SUSPENDED`, `draft`/`in_review`/`rejected`/`deleted`/kosong → `NOT_FOUND`).
  - `codes.test.ts`: uji format `^TW-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$` tidak mengandung `0,O,1,I,L`, unbiased rejection sampling (uji byte `>= 248` dilewati tidak menyebabkan modulo bias), format `public_id` 12 karakter lowercase aman, panjang `generateRandomToken` 32 byte base64url, serta `isValidOrderCode`/`isValidPublicId`.
- [ ] **Step 2: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 3: Implementasi `apps-script/src/core/status.ts` dan `apps-script/src/core/codes.ts`**
- [ ] **Step 4: Jalankan Vitest dan pastikan HIJAU (GREEN)**
  Run: `npm run test && npm run typecheck`
- [ ] **Step 5: Commit**
  `git add apps-script/src/core/status.ts apps-script/src/core/codes.ts apps-script/tests/status.test.ts apps-script/tests/codes.test.ts && git commit -m "feat(apps-script): tambah mesin status order dan generator order_code/public_id"`

---

### Task 3: Token HMAC & Hash Password (`apps-script/src/core/tokens.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/tokens.ts`
- Create: `apps-script/tests/tokens.test.ts`

**Interfaces:**
- Consumes: `hmacSha256Hex`, `hmacSha256Base64Url`, `utf8ToBytes`, `bytesToUtf8`, `bytesToBase64Url`, `base64UrlToBytes`, `timingSafeEqual` dari `core/crypto.ts`.
- Produces:
  - `UNLOCK_TOKEN_TTL_MS = 12 * 60 * 60 * 1000`
  - `MIN_HMAC_SECRET_LENGTH = 16`
  - `assertValidHmacSecret(secret: string): void` (melempar error bila kosong atau `< 16` karakter — tanpa fallback!)
  - `hashManageToken(secret: string, rawToken: string): string`
  - `verifyManageToken(secret: string, rawToken: string, expectedHash: string): boolean`
  - `UnlockTokenPayload = { pid: string; exp: number }`
  - `createUnlockToken(secret: string, pid: string, nowMs?: number, ttlMs?: number): { token: string; expiresAt: number }`
  - `VerifyUnlockTokenResult = { valid: true; payload: UnlockTokenPayload } | { valid: false; reason: "MALFORMED" | "INVALID_SIGNATURE" | "EXPIRED" | "PID_MISMATCH" }`
  - `verifyUnlockToken(secret: string, token: string, expectedPid: string, nowMs?: number): VerifyUnlockTokenResult`
  - `hashGiftPassword(secret: string, salt: string, password: string): string` (`HMAC-SHA256(HMAC_SECRET, salt + password)`)
  - `verifyGiftPassword(secret: string, salt: string, password: string, expectedHash: string): boolean`

- [ ] **Step 1: Tulis tes gagal (RED) di `apps-script/tests/tokens.test.ts`**
  Uji:
  - `assertValidHmacSecret` menolak string kosong, spasi saja, dan `< 16` karakter.
  - `hashManageToken` + `verifyManageToken` lulus untuk token benar, gagal untuk token salah/secret berbeda.
  - `createUnlockToken` menghasilkan format `<base64url(payload)>.<hmac>` dengan `exp = nowMs + 12 jam`; `verifyUnlockToken` lulus pada `nowMs`, lulus pada batas `exp`, gagal `EXPIRED` pada `exp + 1`, gagal `PID_MISMATCH` untuk `pid` lain, gagal `INVALID_SIGNATURE` bila payload/tanda tangan diubah 1 karakter atau secret berbeda, gagal `MALFORMED` bila format tanpa titik/JSON rusak.
  - `hashGiftPassword` + `verifyGiftPassword`: identik dengan rumus `HMAC-SHA256(secret, salt + password)`, garam berbeda menghasilkan hash berbeda untuk password sama, menolak password salah/garam kosong/hash kosong.
- [ ] **Step 2: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 3: Implementasi `apps-script/src/core/tokens.ts`**
- [ ] **Step 4: Jalankan Vitest dan pastikan HIJAU (GREEN)**
  Run: `npm run test && npm run typecheck`
- [ ] **Step 5: Commit**
  `git add apps-script/src/core/tokens.ts apps-script/tests/tokens.test.ts && git commit -m "feat(apps-script): tambah token HMAC manage/unlock dan hash password per gift"`

---

### Task 4: Validator Embed URL (`core/embed.ts`) & Helper Rate Limit (`core/ratelimit.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/embed.ts`
- Create: `apps-script/src/core/ratelimit.ts`
- Create: `apps-script/tests/embed.test.ts`
- Create: `apps-script/tests/ratelimit.test.ts`

**Interfaces:**
- Produces (`core/embed.ts`):
  - `ALLOWED_EMBED_HOSTS = ["open.spotify.com", "youtube.com", "www.youtube.com", "youtu.be", "music.youtube.com"] as const`
  - `EmbedValidationResult = { ok: true; provider: "spotify" | "youtube"; embedUrl: string } | { ok: false; error: string }`
  - `validateAndNormalizeEmbedUrl(rawUrl: string): EmbedValidationResult` (parser string/regex murni TANPA `new URL()` agar aman di GAS V8)
- Produces (`core/ratelimit.ts`):
  - `CacheStore = { get(key: string): string | null; put(key: string, value: string, expirationInSeconds: number): void }`
  - `UNLOCK_RATE_LIMIT = { limit: 5, windowSec: 15 * 60 }`
  - `VIEW_DEDUPE_WINDOW_SEC = 30 * 60`
  - `PUBLIC_CONFIG_CACHE_TTL_SEC = 5 * 60`
  - `checkAndConsumeRateLimit(store: CacheStore, rule: { key: string; limit: number; windowSec: number }, nowMs?: number): { allowed: boolean; remaining: number; count: number; retryAfterSec: number }`
  - `checkAndMarkViewDedupe(store: CacheStore, pid: string, viewerKey: string): { shouldCount: boolean }`

- [ ] **Step 1: Tulis tes gagal (RED) untuk `embed.test.ts` dan `ratelimit.test.ts`**
  - `embed.test.ts`:
    - Spotify track/album/playlist (termasuk `/intl-id/track/...`, query `?si=...`, dan URL `/embed/...` yang sudah dinormalisasi) → `https://open.spotify.com/embed/<kind>/<id>?utm_source=generator`.
    - YouTube (`youtube.com/watch?v=...`, `www.youtube.com/watch?v=...&t=30`, `youtu.be/<id>`, `music.youtube.com/watch?v=...`, `/embed/<id>`, `/shorts/<id>`) → `https://www.youtube-nocookie.com/embed/<id>`.
    - Tolak: `http://` (non-HTTPS), `javascript:`, `data:`, host tidak di-whitelist (`evil.com`, `open.spotify.com.evil.com`, `youtube.com@evil.com`), ID video bukan 11 karakter, path Spotify bukan `track|album|playlist`, string kosong.
  - `ratelimit.test.ts`:
    - 5 panggilan pertama pada jendela 15 menit → `allowed: true` (`remaining` 4..0); panggilan ke-6 → `allowed: false` (`retryAfterSec > 0`).
    - Objek berbeda (gift A vs gift B) memiliki kuota terpisah.
    - Setelah waktu melewati `windowSec`, kuota kembali reset ke `allowed: true`.
    - `checkAndMarkViewDedupe`: panggilan pertama `shouldCount: true` (menyimpan TTL 1800 detik), panggilan kedua dalam jendela `shouldCount: false`, `viewerKey` berbeda dihitung terpisah, sanitasi `viewerKey` tak valid/kosong aman.
- [ ] **Step 2: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 3: Implementasi `apps-script/src/core/embed.ts` dan `apps-script/src/core/ratelimit.ts`**
- [ ] **Step 4: Jalankan Vitest dan pastikan HIJAU (GREEN)**
  Run: `npm run test && npm run typecheck`
- [ ] **Step 5: Commit**
  `git add apps-script/src/core/embed.ts apps-script/src/core/ratelimit.ts apps-script/tests/embed.test.ts apps-script/tests/ratelimit.test.ts && git commit -m "feat(apps-script): tambah validator embedUrl murni dan helper rate limit/dedupe"`

---

### Task 5: Validator `gift.json` `birthday-story` & `theme_json` (`core/gift-validation.ts`) (TDD)

**Files:**
- Create: `apps-script/src/core/gift-validation.ts`
- Create: `apps-script/tests/gift-validation.test.ts`

**Interfaces:**
- Consumes: `validateAndNormalizeEmbedUrl` dari `core/embed.ts`.
- Produces:
  - `ThemePresetId = "rose" | "midnight-gold" | "sage" | "sunset" | "ocean"`
  - `MotionStyle = "calm" | "playful" | "cinematic"`
  - `GiftThemeConfig = { presetId: ThemePresetId; motion: MotionStyle }`
  - `BirthdayStoryGiftContent` (sesuai `ARCHITECTURE.md` §9 & `TEMPLATES.md` §1)
  - `MAX_CONTENT_JSON_CHARS = 50_000`
  - `validateThemeConfig(raw: unknown): { ok: true; value: GiftThemeConfig } | { ok: false; errors: string[] }`
  - `validateBirthdayStoryContent(raw: unknown, options?: { allowedAssetIds?: ReadonlySet<string> }): { ok: true; value: BirthdayStoryGiftContent } | { ok: false; errors: string[] }`

- [ ] **Step 1: Tulis tes gagal (RED) di `apps-script/tests/gift-validation.test.ts`**
  Uji:
  - Payload `birthday-story` lengkap valid (dengan `quiz` aktif, `letter` aktif, `music.mode: "embed"` terkonversi ke URL embed resmi, `intro.lines` menyertakan baris jeda `""`).
  - Payload valid dengan `quiz.enabled: false` (questions kosong) dan `letter.enabled: false` (paragraphs kosong).
  - Penolakan: `meta.templateId !== "birthday-story"`, `recipient.name` kosong / `> 40` char, `sender.name` kosong / `> 40` char, `photos.length > 12`, `photos[].assetId` di luar `allowedAssetIds` bila diberikan, `intro.lines` kosong / `> 4` / semua baris kosong, `quiz.enabled: true` tanpa pertanyaan / `> 5` pertanyaan / opsi `< 2` atau `> 4` / `correctIndex` di luar indeks opsi, `letter` paragraf `> 8` / satu paragraf `> 400` char / total paragraf `> 1500` char, `finale.headline > 40`, `finale.polaroidPhotoIndex >= photos.length` saat `photos.length > 0`, `embedUrl` non-whitelist, ukuran serialisasi `> 50.000` karakter.
  - `validateThemeConfig`: lulus untuk kelima preset × 3 gaya gerak; tolak preset/gerak asing.
- [ ] **Step 2: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 3: Implementasi `apps-script/src/core/gift-validation.ts`**
- [ ] **Step 4: Jalankan Vitest dan pastikan HIJAU (GREEN)**
  Run: `npm run test && npm run typecheck`
- [ ] **Step 5: Commit**
  `git add apps-script/src/core/gift-validation.ts apps-script/tests/gift-validation.test.ts && git commit -m "feat(apps-script): tambah validator murni gift.json birthday-story dan theme_json"`

---

### Task 6: Handler Action Fase 1 (`core/handlers.ts`) + Bersih-bersih `core/envelope.ts` + Uji Eksplisit Anti-Kebocoran Gift Terkunci (TDD)

**Files:**
- Modify: `apps-script/src/core/envelope.ts`
- Modify: `apps-script/tests/envelope.test.ts`
- Create: `apps-script/src/core/handlers.ts`
- Create: `apps-script/tests/handlers.test.ts`

**Interfaces:**
- Consumes: `core/envelope.ts`, `core/status.ts`, `core/tokens.ts`, `core/ratelimit.ts`, `core/gift-validation.ts`.
- Produces (`core/handlers.ts`):
  - `GiftRepository` (antarmuka baca/tulis Sheet yang diinjeksi dari `sheets.ts` di produksi dan mock di Vitest)
  - `HandlerDeps = { repo: GiftRepository; cache: CacheStore; getHmacSecret: () => string; nowMs?: () => number }`
  - `handleGetPublicConfig(deps: HandlerDeps): ApiResponse<PublicConfigData>` (cache 5 menit di `CacheService`)
  - `handleGetGift(body: Record<string, unknown>, deps: HandlerDeps): ApiResponse<LockedGiftData | UnlockedGiftData>`
  - `handleUnlock(body: Record<string, unknown>, deps: HandlerDeps): ApiResponse<{ unlockToken: string; expiresAt: number }>`
  - `handleView(body: Record<string, unknown>, deps: HandlerDeps): ApiResponse<{ counted: boolean }>`

- [ ] **Step 1: Bersihkan `validateSpikeUploadPayload` dari `core/envelope.ts` & perbarui `tests/envelope.test.ts`**
- [ ] **Step 2: Tulis tes gagal (RED) di `apps-script/tests/handlers.test.ts`**
  Wajib mencakup seluruh skenario termasuk **pengujian eksplisit gift ber-password (Requirement #6)**:
  1. `getPublicConfig`: mengembalikan `priceIdr`, `adminWa`, `qrisUrl`, `payInstructions`, `termsVersion`, `templates`, `musicTracks`; panggilan kedua membaca dari cache (`repo.readSettingsMap` hanya terpanggil 1 kali dalam 5 menit).
  2. `getGift` gift aktif **tanpa password**: mengembalikan `{ locked: false, publicId, templateId, theme, content, photoUrls, musicTrack, expiresAt }` dalam satu respons.
  3. **`getGift` gift ber-password TANPA `unlockToken` (PENGUJIAN EKSPLISIT KEAMANAN):**
     - Mengembalikan `{ ok: true, data: { locked: true, publicId, templateId, theme, hint } }`.
     - Asersi eksplisit: `Object.keys(res.data)` HANYA `["locked", "publicId", "templateId", "theme", "hint"]`.
     - Asersi eksplisit: `JSON.stringify(res)` TIDAK mengandung nama penerima/pengirim, isi surat, teks kuis, `assetId`, maupun `drive_file_id` (`"1DRV_SECRET_PHOTO_ID_XYZ"`).
     - Asersi eksplisit: `repo.findPhotoAssetsByOrderCode` terpanggil **0 kali**!
  4. **`getGift` gift ber-password dengan `unlockToken` salah / kedaluwarsa / milik gift lain:** tetap mengembalikan `{ locked: true, ... }` tanpa membocorkan konten/ID foto.
  5. `unlock`: password salah mengembalikan `FORBIDDEN`; percobaan ke-6 dalam 15 menit mengembalikan `RATE_LIMITED`; password benar mengembalikan `{ unlockToken, expiresAt }` dan `getGift` berikutnya dengan token tersebut mengembalikan `{ locked: false, content, photoUrls, ... }`.
  6. `HMAC_SECRET` tidak diatur (`getHmacSecret` melempar error): `getGift` ber-password & `unlock` mengembalikan `INTERNAL` (tidak pernah memakai fallback rahasia).
  7. Status gift: `EXPIRED` (status `expired` atau `expires_at` lewat), `SUSPENDED` (`is_suspended: true`), `NOT_FOUND` (slug tidak ada / order `draft` / `in_review` / `rejected` / `deleted` / baris lama tanpa order aktif).
  8. `view`: gift aktif pertama kali → `counted: true` & memanggil `incrementGiftViewCount`; panggilan ulang dengan `viewerKey` sama dalam 30 menit → `counted: false` (dedupe); gift `suspended` / `expired` / `NOT_FOUND` → diabaikan (`counted: false`, tidak menulis ke Sheet).
- [ ] **Step 3: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 4: Implementasi `apps-script/src/core/handlers.ts`**
  Catatan keamanan penting: saat `getGift` memuat `content_json` & `theme_json`, parse JSON secara defensif (bila baris lama korup, kembalikan `INTERNAL` atau `NOT_FOUND` tanpa crash); untuk gift aktif yang tidak terkunci atau sudah ter-unlock, bangun `photoUrls[assetId] = "https://drive.google.com/thumbnail?id=" + encodeURIComponent(driveFileId) + "&sz=w1600"` hanya untuk `assetId` yang dimiliki order tersebut di tab `Assets`.
- [ ] **Step 5: Jalankan Vitest dan pastikan semua tes HIJAU (GREEN)**
  Run: `npm run test && npm run typecheck`
- [ ] **Step 6: Commit**
  `git add apps-script/src/core/envelope.ts apps-script/src/core/handlers.ts apps-script/tests/envelope.test.ts apps-script/tests/handlers.test.ts && git commit -m "feat(apps-script): tambah handler Fase 1 dan uji anti-kebocoran gift terkunci"`

---

### Task 7: Integrasi Layanan Apps Script (`auth.ts`, `sheets.ts`, `drive.ts`, `Code.ts`, `build.mjs`)

**Files:**
- Create: `apps-script/src/auth.ts`
- Modify: `apps-script/src/sheets.ts`
- Modify: `apps-script/src/drive.ts`
- Modify: `apps-script/src/Code.ts`
- Modify: `apps-script/build.mjs`

**Interfaces:**
- Consumes: `core/handlers.ts`, `core/crypto.ts`, `core/tokens.ts`, `core/codes.ts`, `core/schema.ts`.
- Produces: Endpoint Web App `doGet` (`?action=ping`) & `doPost` (`ping`, `getPublicConfig`, `getGift`, `unlock`, `view`), fungsi global `setupDatabase()` dan `seedDemoBirthdayStoryGifts()`.

- [ ] **Step 1: Buat `apps-script/src/auth.ts`**
  - `getHmacSecret()`: membaca `PropertiesService.getScriptProperties().getProperty("HMAC_SECRET")`, memvalidasi via `assertValidHmacSecret` (tanpa fallback hardcoded!).
  - `gasRandomBytes(length: number)`: menggabungkan `Utilities.getUuid()` berulang dan men-hash dengan `sha256` dari `core/crypto.ts` hingga memenuhi `length` byte.
- [ ] **Step 2: Perbarui `apps-script/src/sheets.ts`**
  - Hapus `measureSheetReadForSpike` & `SpikeSheetReadStats`.
  - Implementasikan `createSheetsRepository(): GiftRepository`:
    - Semua pembacaan dalam 1 batch `getValues()` per tab yang diperlukan.
    - Penanganan defensif terhadap baris lama/kosong pada tab `Gifts`, `Orders`, `Templates`, `Settings`, `Music`, `Assets`.
    - `incrementGiftViewCount(publicId, nowIso)` dibungkus `LockService.getScriptLock().tryLock(10_000)` (throw `"SERVER_BUSY"` bila gagal) dan menulis 3 kolom `[view_count, first_viewed_at, last_viewed_at]` dalam satu `setValues`.
  - Tambah `seedDemoBirthdayStoryGifts()` (idempoten, dibungkus `LockService`, hanya menambah 2 baris demo fiktif Sari & Bimo — `demo-sari-bimo` tanpa kunci dan `demo-sari-kunci` ber-password `"bintang25"` yang di-hash dengan `HMAC_SECRET` — jika `order_code`/`public_id` tersebut belum ada, sehingga baris lama di Sheet uji aman tidak tersentuh).
- [ ] **Step 3: Bersihkan `apps-script/src/drive.ts`**
  Hapus seluruh kode spike (`saveSpikePhoto`, `cleanupSpikeFiles`, `getOrCreateSpikeFolder`, `MAX_SPIKE_FILES`, `countFilesInFolder`). Pertahankan hanya `getOrCreateRootFolder()`.
- [ ] **Step 4: Perbarui `apps-script/src/Code.ts` dan `apps-script/build.mjs`**
  - Hapus `spike_latency`, `spike_upload`, `spike_cleanup`, `verifySpikeKey`, `containerWarm`.
  - `ping` melaporkan `phase: 1`.
  - Routing `doPost`: `ping`, `getPublicConfig`, `getGift`, `unlock`, `view`.
  - Tambahkan wrapper global `seedDemoBirthdayStoryGifts` di footer `apps-script/build.mjs`.
- [ ] **Step 5: Verifikasi build & tes `apps-script/`**
  Run (di `apps-script/`): `npm run typecheck && npm run test && npm run build`
  Expected: 0 error TypeScript, seluruh tes Vitest lulus, `dist/Code.js` & `dist/appsscript.json` terhasilkan bersih tanpa referensi `spike_`.
- [ ] **Step 6: Commit**
  `git add apps-script/src/ apps-script/build.mjs && git commit -m "feat(apps-script): implementasi action Fase 1 dan hapus endpoint spike Fase 0"`

---

### Task 8: Setup Vitest Frontend + `lib/embed.ts`, `lib/themes.ts` (5 Preset WCAG AA), & `lib/api/` Fase 1 (TDD)

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `lib/embed.ts`
- Create: `lib/themes.ts`
- Modify: `lib/api/types.ts`
- Modify: `lib/api/gas.ts`
- Create: `tests/embed.test.ts`
- Create: `tests/themes.test.ts`

**Interfaces:**
- Produces (`lib/embed.ts`): `validateAndNormalizeEmbedUrl(rawUrl: string): { ok: true; provider: "spotify" | "youtube"; embedUrl: string } | { ok: false; error: string }`
- Produces (`lib/themes.ts`):
  - `THEME_PRESET_IDS = ["rose", "midnight-gold", "sage", "sunset", "ocean"] as const`
  - `MOTION_STYLES = ["calm", "playful", "cinematic"] as const`
  - `ThemePresetId`, `MotionStyle`, `GiftThemeConfig`, `ThemeTokens`, `MotionConfig`, `ThemePreset`, `ResolvedTheme`
  - `THEME_PRESETS: Record<ThemePresetId, ThemePreset>`
  - `MOTION_CONFIGS: Record<MotionStyle, MotionConfig>`
  - `resolveTheme(config?: Partial<GiftThemeConfig> | null): ResolvedTheme`
  - `contrastRatio(hexA: string, hexB: string): number` (helper WCAG 2.1 untuk verifikasi tes)
- Produces (`lib/api/types.ts` & `lib/api/gas.ts`): `GiftApi` dengan `ping`, `getPublicConfig`, `getGift`, `unlock`, `view`.

- [ ] **Step 1: Tambahkan `vitest` di root `package.json` (`devDependencies` + `"test": "vitest run"`) dan buat `vitest.config.ts`**
  `vitest.config.ts` menggunakan `environment: "node"`, `include: ["tests/**/*.test.ts"]`, alias `@` → `.`.
  (Di perangkat Android lokal, sinkronkan instalasi ke cache f2fs `$HOME/.cache/temu_gift-exec`.)
- [ ] **Step 2: Tulis tes gagal (RED) di `tests/embed.test.ts` dan `tests/themes.test.ts`**
  - `tests/embed.test.ts`: uji konversi Spotify & YouTube valid + penolakan host non-whitelist / `http:` / `javascript:`.
  - `tests/themes.test.ts`:
    - Pastikan tepat 5 preset (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dan 3 gaya gerak (`calm`, `playful`, `cinematic`) terdaftar dengan gerak default sesuai `docs/TEMPLATES.md` §4 (`rose: calm`, `midnight-gold: cinematic`, `sage: calm`, `sunset: playful`, `ocean: playful`).
    - Hitung rasio kontras WCAG 2.1 untuk **semua 5 preset** dan pastikan `>= 4.5` pada pasangan: `text/bg`, `text/surface`, `muted/bg`, `muted/surface`, `onPrimary/primary`, `primary/bg`, `primary/surface`.
    - Uji `resolveTheme()` fallback aman saat input `null`/preset tidak dikenal.
- [ ] **Step 3: Jalankan Vitest frontend dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 4: Implementasi `lib/embed.ts`, `lib/themes.ts`, dan perbarui `lib/api/types.ts` & `lib/api/gas.ts`**
  - Hapus `spikeLatency`, `spikeUpload`, `spikeCleanup` dan tipe `Spike*` dari `lib/api/`.
  - Tambahkan metode `getPublicConfig()`, `getGift({ slug, unlockToken? })`, `unlock({ slug, password })`, `view({ publicId, viewerKey })`.
- [ ] **Step 5: Jalankan Vitest frontend & typecheck, pastikan HIJAU (GREEN)**
  Run: `npm run test && npx tsc --noEmit`
- [ ] **Step 6: Commit**
  `git add package.json package-lock.json vitest.config.ts lib/ tests/embed.test.ts tests/themes.test.ts && git commit -m "feat(frontend): tambah Vitest, 5 preset tema WCAG AA, embed validator, dan kontrak GiftApi Fase 1"`

---

### Task 9: Tipografi Lokal (`next/font/google`), `ThemeProvider`, `TemplateDefinition`, `SceneRunner`, & `MusicPlayer`

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`
- Create: `templates/types.ts`
- Create: `components/gift/ThemeProvider.tsx`
- Create: `components/gift/SceneRunner.tsx`
- Create: `components/gift/MusicPlayer.tsx`

**Interfaces:**
- Consumes: `lib/themes.ts`, `lib/embed.ts`, `framer-motion`, `lucide-react`.
- Produces:
  - `ThemeProvider`, `useGiftTheme`
  - `TemplateId`, `SceneProps`, `SceneDefinition`, `TemplateDefinition`
  - `SceneRunner`
  - `MusicPlayer` (mendukung `mode: "none" | "library" | "embed"`, audio hanya mulai setelah interaksi pengguna)

- [ ] **Step 1: Perbarui `app/layout.tsx` & `app/globals.css`**
  - Muat 3 font lokal lewat `next/font/google`: `Plus_Jakarta_Sans` (`--font-sans`), `Playfair_Display` (`--font-serif`), `Caveat` (`--font-script`), semuanya `subsets: ["latin"]`, `display: "swap"`.
  - Tempel variabel font pada `<html lang="id" className={`${plusJakartaSans.variable} ${playfairDisplay.variable} ${caveat.variable}`}>`.
  - Perbarui `metadata` ke Temu Waktu Gift (Bahasa Indonesia, tanpa teks "Fase 0 Spike").
  - Di `app/globals.css`, petakan `@theme inline` untuk `--font-sans`, `--font-serif`, `--font-script`, kelas utilitas font, serta pertahankan `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 2: Buat `templates/types.ts`**
  Definisikan `TemplateId`, `SceneProps<TContent>`, `SceneDefinition<TContent>`, `TemplateDefinition<TContent>`.
- [ ] **Step 3: Buat `components/gift/ThemeProvider.tsx`**
  Menyuntikkan `--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--on-primary`, `--accent`, `--border` pada kontainer bertema serta menyediakan hook `useGiftTheme()`.
- [ ] **Step 4: Buat `components/gift/SceneRunner.tsx`**
  - Memfilter `template.scenes` dalam urutan tetap berdasarkan `scene.isEnabled(content)` (tidak pernah mengizinkan pengurutan ulang).
  - Memanggil `onFirstSceneStart()` tepat sekali saat scene aktif pertama dipasang.
  - Menggunakan `AnimatePresence mode="wait"` + `useReducedMotion()` dari `framer-motion`: jika reduced-motion aktif, gunakan transisi instan tanpa pergeseran posisi.
  - Menampilkan indikator progres ringkas dan aksesibel di bagian atas layar (`aria-label`) serta menghormati `min-h-[100dvh]` dan safe area mobile.
- [ ] **Step 5: Buat `components/gift/MusicPlayer.tsx`**
  - Mode `none`: mengembalikan `null`.
  - Mode `library`: tombol mengambang `>= 44×44px` dengan `<audio preload="none" loop>` — **tidak pernah auto-play**; pemutaran hanya dipanggil pada klik/ketukan eksplisit pengguna, menangani `play()` rejection dan `onError` secara halus (Bahasa Indonesia).
  - Mode `embed`: validasi ulang lewat `validateAndNormalizeEmbedUrl`; `<iframe>` Spotify/YouTube **baru dimuat saat pengguna mengetuk tombol musik** ("Putar Musik"), disajikan dalam panel ringkas yang dapat dibuka/tutup dengan tombol `>= 44×44px`.
- [ ] **Step 6: Verifikasi typecheck & lint**
  Run: `npx tsc --noEmit && npm run lint`
- [ ] **Step 7: Commit**
  `git add app/layout.tsx app/globals.css templates/types.ts components/gift/ && git commit -m "feat(frontend): tambah font lokal next/font, ThemeProvider, SceneRunner, dan MusicPlayer"`

---

### Task 10: Skema Zod `birthday-story` (TDD) + `demoContent` Fiktif + Ilustrasi SVG Lokal + `docs/ASSETS.md`

**Files:**
- Create: `templates/birthday-story/schema.ts`
- Create: `tests/birthday-story-schema.test.ts`
- Create: `templates/birthday-story/demo.ts`
- Create: `public/demo/birthday-cake.svg`
- Create: `public/demo/birthday-picnic.svg`
- Create: `public/demo/birthday-sparkler.svg`
- Create: `docs/ASSETS.md`

**Interfaces:**
- Consumes: `zod` v4, `lib/embed.ts`.
- Produces: `birthdayStoryContentSchema`, `BirthdayStoryContent`, `birthdayStoryDemoContent`, `birthdayStoryDemoPhotoUrls`.

- [ ] **Step 1: Tulis tes gagal (RED) di `tests/birthday-story-schema.test.ts`**
  Uji dengan Vitest:
  - `birthdayStoryContentSchema.safeParse(validPayload)` sukses termasuk normalisasi `embedUrl` dan baris jeda `""` pada `intro.lines`.
  - Validasi `birthdayStoryDemoContent` lolos `birthdayStoryContentSchema` tanpa error dan tidak mengandung data pribadi.
  - Penolakan seluruh batas `TEMPLATES.md` §1 & `ARCHITECTURE.md` §9: `recipient.name` kosong/`> 40`, `sender.name` kosong/`> 40`, `photos > 12`, `intro.lines` 0/`> 4`/semua kosong, `quiz` aktif tanpa pertanyaan/`> 5`/opsi `< 2` atau `> 4`/`correctIndex` di luar rentang, `letter` aktif tanpa paragraf/`> 8` paragraf/paragraf `> 400`/total `> 1500` karakter, `finale.headline > 40`, `finale.polaroidPhotoIndex` di luar indeks `photos`, `embedUrl` host tak dikenal.
- [ ] **Step 2: Jalankan Vitest dan pastikan GAGAL (RED)**
  Run: `npm run test`
- [ ] **Step 3: Implementasi `templates/birthday-story/schema.ts`**
- [ ] **Step 4: Buat 3 ilustrasi SVG orisinal lokal (`public/demo/*.svg`), `templates/birthday-story/demo.ts` (100% fiktif: Sari & Bimo), dan `docs/ASSETS.md`**
  - Pastikan tidak ada gambar karakter pihak lain, tidak ada foto/nama/surat/lagu pribadi nyata.
  - Catat sumber & lisensi font (`next/font/google`) serta 3 ilustrasi SVG orisinal di `docs/ASSETS.md`.
- [ ] **Step 5: Jalankan Vitest dan pastikan HIJAU (GREEN)**
  Run: `npm run test && npx tsc --noEmit`
- [ ] **Step 6: Commit**
  `git add templates/birthday-story/schema.ts templates/birthday-story/demo.ts tests/birthday-story-schema.test.ts public/demo/ docs/ASSETS.md && git commit -m "feat(birthday-story): tambah skema zod teruji, demoContent fiktif, dan aset SVG orisinal"`

---

### Task 11: Scene `birthday-story` (`Unlock`, `Intro`, `Quiz`, `Letter`, `Finale`) & Registry Template

**Files:**
- Create: `templates/birthday-story/scenes/UnlockScene.tsx`
- Create: `templates/birthday-story/scenes/IntroScene.tsx`
- Create: `templates/birthday-story/scenes/QuizScene.tsx`
- Create: `templates/birthday-story/scenes/LetterScene.tsx`
- Create: `templates/birthday-story/scenes/FinaleScene.tsx`
- Create: `templates/birthday-story/index.ts`
- Create: `templates/index.ts`

**Interfaces:**
- Consumes: `templates/types.ts`, `templates/birthday-story/schema.ts`, `templates/birthday-story/demo.ts`, `components/gift/ThemeProvider.tsx`, `framer-motion`, `canvas-confetti`, `lucide-react`.
- Produces: `UnlockScene`, `birthdayStoryTemplate`, `TEMPLATE_REGISTRY`, `getTemplate`, `getAvailableTemplates`, `getAvailableTemplateIds`.

- [ ] **Step 1: Buat `UnlockScene.tsx`**
  - Menerima `{ hint, onSubmitPassword: (password: string) => Promise<{ ok: boolean; errorMessage?: string; rateLimited?: boolean }>, heading? }`.
  - Estetika amplop tersegel sesuai `DESIGN.md` ("Surat Pribadi di Genggaman"), input kata sandi minimal `16px` (`text-base`), tombol tampil/sembunyikan sandi dan tombol "Buka Hadiah" minimal `44×44px`, pesan petunjuk & error ramah dalam Bahasa Indonesia.
- [ ] **Step 2: Buat `IntroScene.tsx`**
  - Merender `content.scenes.intro.lines` bertahap (baris `""` menjadi jeda/ruang napas), menampilkan sapaan dari `recipient.nickname || recipient.name`, hormati `prefers-reduced-motion`, tombol lanjut `>= 44×44px`.
- [ ] **Step 3: Buat `QuizScene.tsx`**
  - Merender pertanyaan satu per satu dari `content.scenes.quiz.questions`, opsi tombol `min-h-[48px]` (`>= 44×44px`), `text-base` (`16px`), umpan balik hangat & playful dalam Bahasa Indonesia saat memilih jawaban (tidak memblokir progres bila salah), tombol lanjut ke pertanyaan berikutnya / `onNext`.
- [ ] **Step 4: Buat `LetterScene.tsx`**
  - Permukaan kertas surat `--surface` di atas `--bg` dengan garis tepi `--border` (tanpa nested card berlebihan), panjang baris `max-w-[65ch]`, font body `>= 16px` (`leading-relaxed`), paragraf pertama bergaya sapaan, tanda tangan `content.scenes.letter.signature` dalam `font-script` (`text-2xl` / `>= 24px`), tombol lanjut `>= 44×44px`.
- [ ] **Step 5: Buat `FinaleScene.tsx`**
  - Judul `content.scenes.finale.headline` dengan `font-serif`, bingkai polaroid terangkat halus (`shadow` lembut pada tema terang, border elegan pada `midnight-gold`), menampilkan `photos[polaroidPhotoIndex]` dengan `alt` bersumber dari `polaroidCaption || photo.caption || "Foto kenangan ulang tahun"`, caption polaroid di bawah foto, pemilih thumbnail bila ada `> 1` foto (`>= 44×44px`), `canvas-confetti` memakai warna `--primary` & `--accent` **HANYA bila `prefers-reduced-motion` tidak aktif**, tombol putar ulang opsional, dan credit kecil "Dibuat dengan Temu Waktu Gift".
- [ ] **Step 6: Buat `templates/birthday-story/index.ts` dan `templates/index.ts`**
  - Daftarkan HANYA `birthday-story` di registry Fase 1 (scene berurutan: `intro`, `quiz` opsional, `letter` opsional, `finale`; `unlock` dirender sebelum `SceneRunner` ketika gift ber-password).
- [ ] **Step 7: Verifikasi typecheck & lint**
  Run: `npx tsc --noEmit && npm run lint`
- [ ] **Step 8: Commit**
  `git add templates/ && git commit -m "feat(birthday-story): bangun scene unlock/intro/quiz/letter/finale dan registry template"`

---

### Task 12: Halaman `/g`, `/demo/[templateId]`, & Placeholder Minimal `/`

**Files:**
- Create: `app/g/layout.tsx`
- Modify: `app/g/page.tsx`
- Create: `app/demo/[templateId]/page.tsx`
- Create: `app/demo/[templateId]/DemoPlayerClient.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `lib/api`, `templates`, `components/gift/{ThemeProvider,SceneRunner,MusicPlayer}`, `templates/birthday-story/scenes/UnlockScene`.
- Produces: Rute ekspor statis `/g`, `/demo/birthday-story`, dan `/` bersih Fase 1.

- [ ] **Step 1: Buat `app/g/layout.tsx` (`robots: { index: false, follow: false }`) dan perbarui `app/g/page.tsx`**
  - Membaca slug dari `window.location.pathname` dengan menormalkan slash akhir (`trailingSlash: false` + rewrite `/g/* /g 200`).
  - Menampilkan layar pembuka/pemuatan bertema sejak frame pertama untuk menutupi jeda cold start Apps Script 2–3,5 detik.
  - Membaca `unlockToken` dari `sessionStorage` (`try/catch` aman untuk private mode), memanggil **satu** `giftApi.getGift({ slug, unlockToken })`.
  - Jika `locked: true` → tampilkan `<ThemeProvider><UnlockScene /></ThemeProvider>`, lalu setelah `giftApi.unlock` sukses, simpan `{ token, expiresAt }` ke `sessionStorage` dan panggil `getGift` ulang dengan token tersebut.
  - Jika `locked: false` → validasi dengan `template.contentSchema`, render `<ThemeProvider><SceneRunner /></ThemeProvider>` + `<MusicPlayer>`, dan pada `onFirstSceneStart` panggil `giftApi.view({ publicId, viewerKey })` terdeduplikasi 30 menit di `localStorage` (+ server `CacheService`).
  - Tampilkan layar informatif ramah Bahasa Indonesia untuk `EXPIRED`, `SUSPENDED`, `NOT_FOUND`, dan error jaringan (dengan tombol coba lagi `>= 44×44px`).
- [ ] **Step 2: Buat `app/demo/[templateId]/page.tsx` & `DemoPlayerClient.tsx`**
  - `generateStaticParams()` mengembalikan `[{ templateId: "birthday-story" }]` (dari `getAvailableTemplateIds()`).
  - `export default async function DemoPage({ params }: { params: Promise<{ templateId: string }> })` menunggu `await params` (konvensi Next.js 16).
  - `DemoPlayerClient` merender `birthday-story` dengan `demoContent` & `demoPhotoUrls`, dilengkapi toolbar demo ringkas (dapat dibuka/tutup agar tidak mengganggu panggung mobile) untuk mencoba **5 preset tema**, **3 gaya gerak**, tombol **Uji Layar Kunci** (simulasi lokal `UnlockScene` dengan sandi demo `"bintang25"`), dan tombol **Mulai Ulang**.
- [ ] **Step 3: Ganti panel uji spike di `app/page.tsx` dengan placeholder minimal Fase 1**
  - Hapus seluruh kode spike (`spikeLatency`, `spikeUpload`, `spikeCleanup`, `SPIKE_SECRET`).
  - Tampilkan halaman pengantar ringkas Bahasa Indonesia untuk Temu Waktu Gift Fase 1 dengan tautan jelas ke `/demo/birthday-story` (`>= 44×44px`).
- [ ] **Step 4: Verifikasi lint, typecheck, test, dan static export build**
  Run: `npm run lint && npx tsc --noEmit && npm run test && npm run build`
  Expected: `out/demo/birthday-story.html`, `out/g.html`, dan `out/index.html` terhasilkan bersih tanpa error.
- [ ] **Step 5: Commit**
  `git add app/ && git commit -m "feat(frontend): bangun halaman /g, /demo/[templateId], dan placeholder minimal /"`

---

### Task 13: Evaluasi & Poles UI via `impeccable` (`critique` → `audit` → `polish` → `document`)

**Files:**
- Modify: komponen `templates/birthday-story/scenes/*`, `components/gift/*`, `app/g/page.tsx`, `app/demo/[templateId]/DemoPlayerClient.tsx` (sesuai temuan relevan)
- Modify: `DESIGN.md`

- [ ] **Step 1: Jalankan `impeccable critique birthday-story`**
  Baca skill `impeccable` (`/data/user/0/com.agy/files/.agents/skills/impeccable/SKILL.md`) dan referensi sub-perintah `critique`; tinjau seluruh scene `birthday-story`, `/g`, dan `/demo/birthday-story` dari sudut hierarki visual, ritme emosional, mobile 360–430px, dan kesesuaian dengan `DESIGN.md` ("Surat Pribadi di Genggaman").
- [ ] **Step 2: Jalankan `impeccable audit birthday-story`**
  Audit aksesibilitas (WCAG AA `>= 4,5:1`, target sentuh `>= 44×44px`, font body `>= 16px`, `alt` foto dari caption, fokus keyboard, `prefers-reduced-motion`), performa mobile, dan kepatuhan anti-CDN / tanpa GSAP.
- [ ] **Step 3: Jalankan `impeccable polish birthday-story`**
  Terapkan perbaikan terarah dari temuan `critique` & `audit` tanpa keluar dari lingkup Fase 1 dan tanpa melanggar 5 preset tema `docs/TEMPLATES.md` §4.
- [ ] **Step 4: Jalankan `impeccable document` (scan mode) → `DESIGN.md`**
  Bekukan nilai token warna eksak dari `lib/themes.ts`, pasangan font lokal (`Plus_Jakarta_Sans`, `Playfair_Display`, `Caveat`), skala tipografi, spasi, radius, bayangan, serta inventaris komponen nyata ke `DESIGN.md` (menggantikan seluruh penanda `[to be resolved during implementation]` dan menghapus komentar `<!-- SEED: ... -->`).
- [ ] **Step 5: Verifikasi ulang gerbang frontend & commit**
  Run: `npm run lint && npx tsc --noEmit && npm run test && npm run build`
  `git add DESIGN.md app/ components/ templates/ lib/ && git commit -m "style(ui): terapkan temuan impeccable critique/audit/polish dan bekukan token di DESIGN.md"`

---

### Task 14: Gerbang Verifikasi Lengkap (`verification-before-completion`) + Sanitasi + Opsional `clasp push`

**Files:**
- Check only (atau perbaikan kecil jika ada temuan)

- [ ] **Step 1: Jalankan seluruh gerbang frontend & tampilkan keluaran lengkap**
  Run:
  - `npm run lint`
  - `npx tsc --noEmit`
  - `npm run test`
  - `npm run build`
- [ ] **Step 2: Jalankan seluruh gerbang Apps Script & tampilkan keluaran lengkap**
  Run (di `apps-script/`):
  - `npm run typecheck`
  - `npm run test`
  - `npm run build`
- [ ] **Step 3: Verifikasi artefak ekspor statis & checklist sanitasi (`TEMPLATES.md` §6)**
  - Cek 0 URL Google Fonts eksternal di `out/`: `grep -rn "fonts.googleapis.com\|fonts.gstatic.com" out/ || echo "OK: 0 CDN font"`
  - Cek 0 GSAP di `out/`: `grep -rni "gsap" out/ || echo "OK: 0 GSAP"`
  - Cek 0 `dangerouslySetInnerHTML` di kode sumber: `grep -rn "dangerouslySetInnerHTML" app/ components/ templates/ lib/ || echo "OK: 0 dangerouslySetInnerHTML"`
  - Cek 0 sisa `spike_latency` / `spike_upload` / `spike_cleanup` / `SPIKE_SECRET` di kode aktif (`apps-script/src/`, `app/`, `lib/`).
  - Cek `git log --stat -n 20` bersih tanpa aset pribadi.
- [ ] **Step 4: Konfirmasi sebelum `clasp push` & uji live (bila diminta pengguna)**
  - Ingatkan pemilik untuk memastikan Script Property `HMAC_SECRET` (>= 32 karakter acak) sudah diatur dan `SPIKE_SECRET` sudah dihapus di Apps Script Editor.
  - Minta konfirmasi sebelum menjalankan `clasp push` jika akan menimpa kode deployment aktif; setelah deploy, uji `ping`, `getPublicConfig`, `getGift` terkunci vs terbuka, `unlock`, dan `view` (atau catat dengan jujur apa yang belum diuji secara live/iOS Safari).

---

### Task 15: Review Kode, Penutup Branch, `docs/DECISIONS.md`, & Handoff Fase 1

**Files:**
- Modify: `docs/DECISIONS.md`
- Create: `docs/handoff/fase-1.md`

- [ ] **Step 1: Jalankan `requesting-code-review` & tangani temuan dengan `receiving-code-review`**
  Tinjau seluruh diff Fase 1 terhadap keamanan (tanpa fallback secret, anti-kebocoran gift terkunci, waktu-konstan, `LockService`, rate limit), static export, aksesibilitas, dan batas lingkup Fase 1.
- [ ] **Step 2: Catat keputusan teknis Fase 1 di `docs/DECISIONS.md`**
  Dokumentasikan keputusan: SHA-256/HMAC-SHA256 murni & parser `embedUrl` bebas-`URL` untuk kompatibilitas GAS V8, arsitektur `core/handlers.ts` berbasis DI, pasangan 3 font lokal `next/font/google`, palet 5 preset WCAG AA, serta runner Vitest frontend.
- [ ] **Step 3: Jalankan `finishing-a-development-branch`**
  Verifikasi semua tes hijau dan tampilkan opsi integrasi branch kepada pemilik (**JANGAN** merge/push sendiri).
- [ ] **Step 4: Tulis handoff Fase 1 via skill `handoff` → `docs/handoff/fase-1.md`**
  Baca `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md` dan tulis ringkasan status, keputusan, daftar teruji & belum teruji (termasuk iOS Safari bila belum diuji langsung), serta langkah berikutnya untuk Fase 2.
