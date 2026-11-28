# Rencana Implementasi Fase 0 — Bootstrap + Spike Teknis

> **For agentic workers:** REQUIRED SUB-SKILL: Gunakan `superpowers:executing-plans` atau `superpowers:subagent-driven-development` untuk mengeksekusi rencana ini tugas demi tugas setelah pengguna menyetujui ("lanjut"). Untuk Fase 0, pemetaan skill di `docs/SKILLS_WORKFLOW.md` §3 menetapkan `writing-plans` dan `verification-before-completion` (ditambah `finishing-a-development-branch` dan `handoff` pada penutup sesuai instruksi pengguna). Langkah menggunakan sintaks checkbox (`- [ ]`).

**Goal:** Membangun fondasi repo frontend (Next.js static export) dan backend Apps Script (`clasp` v3 + TypeScript + Vitest + `setupDatabase()` idempoten), lalu menjalankan seluruh 5 uji Spike Teknis Fase 0 dan mencatat hasilnya di `docs/DECISIONS.md`.

**Architecture:** Frontend adalah aplikasi Next.js App Router dengan `output: 'export'` di root repo yang berkomunikasi ke satu endpoint Google Apps Script `/exec` melalui lapisan abstraksi `lib/api/` (`GiftApi`) menggunakan `POST` ber-`Content-Type: text/plain;charset=utf-8` tanpa preflight CORS. Karena `@google/clasp` v3.4.1 tidak lagi menyertakan transpiler TypeScript bawaan (`ts2gas`), proyek `apps-script/` dibundel dari `src/*.ts` menjadi `dist/Code.js` + `dist/appsscript.json` menggunakan `esbuild` sebelum `clasp push`, sementara fungsi murni di `apps-script/src/core/` diuji langsung dengan Vitest.

**Tech Stack:** Next.js (App Router, `output: 'export'`), React, TypeScript, Tailwind CSS v4, ESLint, `zod`, `framer-motion`, `canvas-confetti`, `lucide-react`, `browser-image-compression`, Google Apps Script V8 (`clasp` 3.4.1), `esbuild`, `@types/google-apps-script`, Vitest, Cloudflare Pages.

**Spec:** `docs/PRD.md`, `docs/ARCHITECTURE.md` (§1–4, §6, §8, §10–11), `docs/TEMPLATES.md` (§4–5), `docs/ANTIGRAVITY_PROMPTS.md` (Bagian C > Fase 0), `docs/DECISIONS.md`, `CONTEXT.md`.

## Global Constraints

- Kerjakan **HANYA** lingkup Fase 0 (bootstrap, `setupDatabase()`, halaman placeholder termasuk `/g`, endpoint `ping`/spike, dan 5 uji spike). Jangan membangun fitur Fase 1/2+.
- Wajib membaca dokumentasi di `node_modules/next/dist/docs/` setelah Next.js terpasang dan **sebelum** menulis konfigurasi atau kode Next.js.
- Frontend memakai `output: 'export'` dan `images: { unoptimized: true }`: tidak ada Route Handler, Server Action, middleware, `next/image` optimizer, atau OG dinamis.
- Semua teks UI dalam Bahasa Indonesia. Istilah mengikuti `CONTEXT.md` (pembeli, penerima, admin, gift, template, scene, tema, paket, order, kode order, tautan kelola, preview, unlock token, masa aktif, masa tenggang).
- Endpoint Apps Script bersifat publik: validasi semua input/kunci di server; tidak ada rahasia di frontend atau di-commit ke git. Endpoint tulis spike (`spike_upload`, `spike_cleanup`) dilindungi `SPIKE_SECRET` di Script Properties (dimasukkan manual oleh penguji di UI saat spike, tidak pernah disimpan di `.env` atau bundel frontend).
- Logika Apps Script yang bisa dipisah ditulis sebagai fungsi murni di `apps-script/src/core/` dan diuji Vitest.
- Semua penulisan ke Google Sheets dibungkus `LockService.getScriptLock()` (`tryLock`); baca/tulis dalam batch (`getValues`/`setValues`).
- Tidak ada `dangerouslySetInnerHTML`, tidak ada script/CSS/font dari CDN; pustaka dari npm, font via `next/font`.
- Hormati `prefers-reduced-motion`; tidak ada data pribadi nyata di repo.
- Jangan commit ID sensitif atau rahasia (`apps-script/.clasp.json` lokal di-gitignore; `.env.example` dan `apps-script/.clasp.json.example` hanya berisi placeholder).
- **Gerbang konfirmasi wajib:** konfirmasi eksplisit ke pemilik tepat sebelum menjalankan `clasp push` pertama kali (menimpa kode Apps Script lama pada `scriptId` milik pemilik di `apps-script/.clasp.json` lokal).
- Jika ada hasil spike yang gagal atau tidak layak, **BERHENTI** sebelum penutup dan laporkan untuk rundingkan arsitektur.

---

## Peta Struktur File Fase 0

| File | Tanggung Jawab |
|---|---|
| `package.json`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs` | Konfigurasi proyek frontend Next.js + Tailwind v4 + ESLint + skrip `typecheck` |
| `next.config.ts` | Konfigurasi `output: 'export'`, `images: { unoptimized: true }`, `trailingSlash: true` (diverifikasi terhadap `node_modules/next/dist/docs/`) |
| `.env.example` | Daftar variabel env frontend (`NEXT_PUBLIC_*`) + dokumentasi Script Properties Apps Script |
| `public/_redirects` | Rewrite Cloudflare Pages untuk `/g/*`, `/preview/*`, `/kelola/*`, `/lacak/*` |
| `public/_headers` | Header keamanan awal (`X-Content-Type-Options`, `Referrer-Policy`, `CSP`, `X-Robots-Tag: noindex, nofollow`) |
| `lib/api/types.ts` | Kontrak tipe `ApiErrorCode`, `ApiResponse<T>`, payload/hasil Fase 0, antarmuka `GiftApi` |
| `lib/api/gas.ts` | Implementasi klien `GiftApi` ke Google Apps Script (`POST`, `text/plain;charset=utf-8`, body JSON string, amplop `{ok, data \| error}`) |
| `lib/api/index.ts` | Ekspor tunggal `lib/api` + instans default `giftApi` |
| `app/layout.tsx`, `app/globals.css` | Layout root Bahasa Indonesia dengan `next/font/google` (`Plus_Jakarta_Sans`), CSS Tailwind v4 + dukungan `prefers-reduced-motion` |
| `app/page.tsx` | Halaman placeholder Fase 0 + panel uji interaktif Spike (a), (b), (c), (e) (tanpa fitur Fase 1+) |
| `app/g/page.tsx` | Halaman klien placeholder `/g` membaca slug dari `window.location.pathname` untuk uji `_redirects` (Spike d) dan pratinjau `thumbnail?id=` (Spike e) |
| `app/preview/page.tsx`, `app/kelola/page.tsx`, `app/lacak/page.tsx` | Halaman klien placeholder minimal agar seluruh target `public/_redirects` tersedia di `out/` |
| `apps-script/package.json`, `apps-script/tsconfig.json`, `apps-script/vitest.config.ts`, `apps-script/build.mjs` | Tooling TypeScript, Vitest, dan bundler `esbuild` untuk `clasp` v3.4.1 |
| `apps-script/appsscript.json` | Manifest GAS V8, Advanced Service `Drive` v2, Web App `USER_DEPLOYING` + `ANYONE_ANONYMOUS` |
| `apps-script/.clasp.json` (lokal, gitignored) & `apps-script/.clasp.json.example` | Konfigurasi `clasp` dengan `"rootDir": "dist"` |
| `apps-script/src/core/schema.ts` | Definisi murni 8 tab + header (`ARCHITECTURE.md` §4), data seed default `Templates` & `Settings`, dan fungsi verifikasi/rekonsiliasi header idempoten |
| `apps-script/src/core/envelope.ts` | Fungsi murni pembuat amplop respons `{ok, data \| error}`, parser request JSON, validator payload spike (`spike_upload`) |
| `apps-script/src/sheets.ts` | Pembacaan `SHEET_ID` (Script Properties -> fallback `getActiveSpreadsheet()`), `setupDatabase()` idempoten ber-`LockService` batch, dan fungsi baca ringan untuk Spike (c) |
| `apps-script/src/drive.ts` | Fungsi bantu Drive untuk `spike_upload` (simpan ke folder `_spike`, akses `ANYONE_WITH_LINK`) dan `spike_cleanup` (hapus permanen via `Drive.Files.remove`) |
| `apps-script/src/Code.ts` | Entry point `doGet`, `doPost` (router `ping`, `spike_latency`, `spike_upload`, `spike_cleanup`), dan `setupDatabase` |
| `apps-script/tests/schema.test.ts`, `apps-script/tests/envelope.test.ts` | Unit test Vitest untuk seluruh fungsi murni di `apps-script/src/core/` |
| `docs/DECISIONS.md` | Pencatatan keputusan teknis (`clasp` v3 + `esbuild`, `trailingSlash`, dsb.) dan hasil nyata Spike (a)–(e) |
| `docs/handoff/fase-0.md` | Dokumen handoff penutup Fase 0 (dibuat setelah spike & verifikasi lulus) |

---

### Task 1: Inisialisasi Frontend Next.js & Membaca Dokumentasi Lokal Next.js

**Files:**
- Create: `package.json`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `next.config.ts`
- Modify: `.gitignore` (verifikasi tidak perlu perubahan atau pastikan aman)

**Interfaces:**
- Produces: Lingkungan frontend Next.js + Tailwind v4 + TypeScript + ESLint + paket npm wajib (`zod`, `framer-motion`, `canvas-confetti`, `lucide-react`, `browser-image-compression`, `@types/canvas-confetti`) serta skrip `npm run lint`, `npm run typecheck`, `npm run build`.

- [ ] **Step 1: Inisialisasi `package.json` dan pasang paket frontend**

Jalankan perintah di root `/sdcard/temu_gift`:
```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
npm init -y
npm install next react react-dom zod framer-motion canvas-confetti lucide-react browser-image-compression
npm install -D typescript @types/react @types/react-dom @types/node @types/canvas-confetti tailwindcss @tailwindcss/postcss eslint eslint-config-next
```
Verifikasi instalasi berhasil tanpa error dan cek versi terpasang:
```bash
node -e "const p=require('./package.json'); console.log({next:p.dependencies.next, react:p.dependencies.react, tailwind:p.devDependencies.tailwindcss})"
```

- [ ] **Step 2: WAJIB baca dokumentasi lokal Next.js di `node_modules/next/dist/docs/`**

Sesuai aturan `AGENTS.md`, daftar dan baca dokumen relevan sebelum menulis `next.config.ts` atau kode `app/`:
```bash
find node_modules/next/dist/docs -maxdepth 4 -type f | sort
```
Baca berkas terkait:
- static exports (`output: 'export'`, `images.unoptimized`, `trailingSlash`)
- `next.config.ts`
- App Router layout/metadata & `next/font`
- ESLint & Tailwind CSS v4 (cek apakah `eslint-config-next` versi terpasang memakai flat config ESM atau legacy).

- [ ] **Step 3: Tulis `package.json` scripts, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, dan `next.config.ts`**

Perbarui `package.json` agar memuat:
```json
{
  "name": "temu-waktu-gift",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit"
  }
}
```
(Catatan: sesuaikan perintah `lint` dengan hasil baca dokumentasi Next.js versi terpasang, misalnya `eslint .` atau `next lint` sesuai rekomendasi di `node_modules/next/dist/docs/`.)

Buat `next.config.ts` (disesuaikan bila dokumentasi lokal Next.js punya konvensi tambahan):
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
```
Buat `tsconfig.json` dengan `strict: true`, `paths: { "@/*": ["./*"] }`, dan `"exclude": ["node_modules", "apps-script", "out", ".next"]` agar `npx tsc --noEmit` di root tidak menabrak tipe global GAS di `apps-script/`.
Buat `postcss.config.mjs` untuk Tailwind v4:
```js
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```
Buat `eslint.config.mjs` sesuai pola resmi Next.js versi terpasang dengan mengabaikan `apps-script/**`, `out/**`, dan `.next/**`.

- [ ] **Step 4: Verifikasi lint & typecheck awal**

Jalankan setelah Task 2 & Task 3 membuat berkas `app/` minimal, lalu commit bersama konfigurasi awal atau commit konfigurasi dasar lebih dulu.

---

### Task 2: Buat Lapisan Klien API `lib/api/{types.ts,gas.ts,index.ts}`

**Files:**
- Create: `lib/api/types.ts`
- Create: `lib/api/gas.ts`
- Create: `lib/api/index.ts`

**Interfaces:**
- Produces:
  - `ApiErrorCode`: `'INVALID_INPUT' | 'NOT_FOUND' | 'FORBIDDEN' | 'LOCKED' | 'EXPIRED' | 'SUSPENDED' | 'RATE_LIMITED' | 'SERVER_BUSY' | 'INTERNAL'`
  - `ApiError`: `{ code: ApiErrorCode; message: string }`
  - `ApiResponse<T>`: `{ ok: true; data: T } | { ok: false; error: ApiError }`
  - `PingResult`, `SpikeLatencyResult`, `SpikeUploadInput`, `SpikeUploadResult`, `SpikeCleanupInput`, `SpikeCleanupResult`
  - `GiftApi`: `{ ping(): Promise<ApiResponse<PingResult>>; spikeLatency(): Promise<ApiResponse<SpikeLatencyResult>>; spikeUpload(input: SpikeUploadInput): Promise<ApiResponse<SpikeUploadResult>>; spikeCleanup(input: SpikeCleanupInput): Promise<ApiResponse<SpikeCleanupResult>> }`
  - `createGasApi(baseUrl?: string): GiftApi`
  - `giftApi: GiftApi`

- [ ] **Step 1: Tulis `lib/api/types.ts`**

```ts
export type ApiErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "LOCKED"
  | "EXPIRED"
  | "SUSPENDED"
  | "RATE_LIMITED"
  | "SERVER_BUSY"
  | "INTERNAL";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

export interface PingResult {
  status: "ok";
  service: string;
  phase: number;
  method: "GET" | "POST";
  timestamp: string;
  serverMs: number;
}

export interface SpikeLatencyResult {
  status: "ok";
  coldStartHint: boolean;
  sheetReadMs: number;
  serverMs: number;
  templateRows: number;
  giftRows: number;
  timestamp: string;
}

export interface SpikeUploadInput {
  spikeKey: string;
  filename: string;
  mime: "image/jpeg" | "image/png" | "image/webp";
  dataBase64: string;
}

export interface SpikeUploadResult {
  fileId: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  thumbnailUrl: string;
  serverMs: number;
}

export interface SpikeCleanupInput {
  spikeKey: string;
  fileIds?: string[];
}

export interface SpikeCleanupResult {
  removedCount: number;
  failedIds: string[];
  serverMs: number;
}

export interface GiftApi {
  ping(): Promise<ApiResponse<PingResult>>;
  spikeLatency(): Promise<ApiResponse<SpikeLatencyResult>>;
  spikeUpload(input: SpikeUploadInput): Promise<ApiResponse<SpikeUploadResult>>;
  spikeCleanup(
    input: SpikeCleanupInput,
  ): Promise<ApiResponse<SpikeCleanupResult>>;
}
```

- [ ] **Step 2: Tulis `lib/api/gas.ts`**

Klien `fetch` menggunakan `POST`, `Content-Type: text/plain;charset=utf-8`, body string JSON, `redirect: "follow"`, validasi runtime respons amplop `{ ok, data | error }` dengan penanganan error jaringan/parsing yang aman:

```ts
import type {
  ApiErrorCode,
  ApiResponse,
  GiftApi,
  PingResult,
  SpikeCleanupInput,
  SpikeCleanupResult,
  SpikeLatencyResult,
  SpikeUploadInput,
  SpikeUploadResult,
} from "./types";

const KNOWN_ERROR_CODES = new Set<ApiErrorCode>([
  "INVALID_INPUT",
  "NOT_FOUND",
  "FORBIDDEN",
  "LOCKED",
  "EXPIRED",
  "SUSPENDED",
  "RATE_LIMITED",
  "SERVER_BUSY",
  "INTERNAL",
]);

function normalizeErrorCode(value: unknown): ApiErrorCode {
  if (typeof value === "string" && KNOWN_ERROR_CODES.has(value as ApiErrorCode)) {
    return value as ApiErrorCode;
  }
  return "INTERNAL";
}

function isApiResponse<T>(value: unknown): value is ApiResponse<T> {
  if (typeof value !== "object" || value === null || !("ok" in value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (obj.ok === true && "data" in obj) {
    return true;
  }
  if (
    obj.ok === false &&
    typeof obj.error === "object" &&
    obj.error !== null &&
    "code" in obj.error &&
    "message" in obj.error
  ) {
    return true;
  }
  return false;
}

export function createGasApi(explicitUrl?: string): GiftApi {
  async function postAction<T>(
    action: string,
    payload: Record<string, unknown> = {},
  ): Promise<ApiResponse<T>> {
    const apiUrl = (explicitUrl ?? process.env.NEXT_PUBLIC_API_URL ?? "").trim();
    if (!apiUrl) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message:
            "URL API belum diatur. Atur NEXT_PUBLIC_API_URL sebelum memanggil layanan.",
        },
      };
    }

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({ action, ...payload }),
        redirect: "follow",
      });

      const rawText = await response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: `Respons server bukan JSON yang valid (HTTP ${response.status}).`,
          },
        };
      }

      if (!isApiResponse<T>(parsed)) {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "Bentuk amplop respons API tidak sesuai kontrak.",
          },
        };
      }

      if (!parsed.ok) {
        return {
          ok: false,
          error: {
            code: normalizeErrorCode(parsed.error.code),
            message: String(parsed.error.message || "Terjadi kesalahan pada server."),
          },
        };
      }

      return parsed;
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Kesalahan jaringan.";
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: `Gagal menghubungi server API: ${detail}`,
        },
      };
    }
  }

  return {
    ping: () => postAction<PingResult>("ping"),
    spikeLatency: () => postAction<SpikeLatencyResult>("spike_latency"),
    spikeUpload: (input) =>
      postAction<SpikeUploadResult>("spike_upload", {
        spikeKey: input.spikeKey,
        filename: input.filename,
        mime: input.mime,
        dataBase64: input.dataBase64,
      }),
    spikeCleanup: (input) =>
      postAction<SpikeCleanupResult>("spike_cleanup", {
        spikeKey: input.spikeKey,
        fileIds: input.fileIds,
      }),
  };
}
```

- [ ] **Step 3: Tulis `lib/api/index.ts`**

```ts
export * from "./types";
export { createGasApi } from "./gas";

import { createGasApi } from "./gas";

export const giftApi = createGasApi();
```

---

### Task 3: Buat Halaman Placeholder Frontend, `public/_redirects`, `public/_headers`, dan `.env.example`

**Files:**
- Create: `app/layout.tsx`
- Create: `app/globals.css`
- Create: `app/page.tsx`
- Create: `app/g/page.tsx`
- Create: `app/preview/page.tsx`
- Create: `app/kelola/page.tsx`
- Create: `app/lacak/page.tsx`
- Create: `public/_redirects`
- Create: `public/_headers`
- Create: `.env.example`

**Interfaces:**
- Consumes: `giftApi` dan `createGasApi` dari `@/lib/api`
- Produces: Static export bersih di `out/` berisi `index.html`, `g/index.html`, `preview/index.html`, `kelola/index.html`, `lacak/index.html`, `_redirects`, `_headers`, serta panel bantu uji Spike Fase 0 di halaman placeholder `/` dan `/g`.

- [ ] **Step 1: Buat `app/layout.tsx` dan `app/globals.css`**

- Gunakan `Plus_Jakarta_Sans` dari `next/font/google` (tanpa CDN eksternal) di `app/layout.tsx`, `lang="id"`, metadata `Temu Waktu Gift — Fase 0`.
- Di `app/globals.css`, pakai `@import "tailwindcss";` dan aturan `@media (prefers-reduced-motion: reduce)` untuk mematikan transisi/animasi.

- [ ] **Step 2: Buat halaman placeholder `app/page.tsx` dengan panel uji Spike Fase 0**

Komponen klien Bahasa Indonesia yang ringkas dan hanya untuk Fase 0:
- Menampilkan status endpoint (`NEXT_PUBLIC_API_URL` atau override URL sementara di state input browser untuk uji cepat tanpa rebuild).
- Tombol **Uji Ping & CORS (Spike a)**: memanggil `ping()`, menampilkan waktu bulat (ms) dan respons JSON.
- Tombol **Uji Latensi Dingin/Hangat (Spike c)**: memanggil `spikeLatency()` 1× atau 5× berurutan, menampilkan `clientMs`, `serverMs`, `sheetReadMs`, `coldStartHint`, min/median/max.
- Panel **Uji Unggah 500 KB × 12 Berurutan (Spike b)** + **Bersihkan File Spike**:
  - Input manual `Kunci Spike` (hanya di memori browser, tidak disimpan ke localStorage/kode).
  - Membangkitkan gambar JPEG/PNG fiktif ~500 KB di browser menggunakan `<canvas>` (atau pola noise acak agar hasil kompresi akurat ~500 KB), mengonversi ke base64, mengunggah 12 kali berurutan via `spikeUpload()`, menampilkan progres per berkas, ukuran byte, durasi per berkas, total waktu, serta `fileId` + tautan uji `/g/uji-spike/?img=<fileId>` untuk Spike (e).
  - Tombol **Hapus File Spike** memanggil `spikeCleanup()` untuk memverifikasi `Drive.Files.remove`.
- Tautan cepat ke `/g/uji-spike-123` untuk menguji rewrite `_redirects` (Spike d).

- [ ] **Step 3: Buat halaman klien placeholder `app/g/page.tsx` dan placeholder minimal `/preview`, `/kelola`, `/lacak`**

- `app/g/page.tsx` (`"use client"`): membaca `window.location.pathname` (ekstrak slug setelah `/g/`), membaca query `?img=<fileId>` opsional dari `window.location.search` (divalidasi ketat dengan regex ID Drive `^[A-Za-z0-9_-]{10,100}$`), menampilkan slug yang terbaca (membuktikan `_redirects` + `trailingSlash` bekerja), dan bila `img` ada, merender `<img src="https://drive.google.com/thumbnail?id=<fileId>&sz=w1600" ... />` dengan indikator `onLoad` / `onError` untuk verifikasi Spike (e) di WhatsApp in-app browser.
- `app/preview/page.tsx`, `app/kelola/page.tsx`, `app/lacak/page.tsx`: komponen klien placeholder 15 baris yang menampilkan nama rute dan pathname, memastikan `out/{preview,kelola,lacak}/index.html` terbangun untuk `public/_redirects`.

- [ ] **Step 4: Buat `public/_redirects`, `public/_headers`, dan `.env.example`**

`public/_redirects`:
```text
/g/*        /g/index.html        200
/preview/*  /preview/index.html  200
/kelola/*   /kelola/index.html   200
/lacak/*    /lacak/index.html    200
```

`public/_headers`:
```text
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://script.google.com https://script.googleusercontent.com; img-src 'self' data: blob: https://drive.google.com https://*.googleusercontent.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com; media-src 'self'; font-src 'self' data:; base-uri 'self'; form-action 'self'

/g/*
  X-Robots-Tag: noindex, nofollow

/preview/*
  X-Robots-Tag: noindex, nofollow

/kelola/*
  X-Robots-Tag: noindex, nofollow

/lacak/*
  X-Robots-Tag: noindex, nofollow
```

`.env.example`:
```dotenv
# Frontend (build-time, publik — JANGAN menaruh rahasia di sini)
NEXT_PUBLIC_API_URL=https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec
NEXT_PUBLIC_SITE_URL=https://gift.temuwaktu.example
NEXT_PUBLIC_TURNSTILE_SITE_KEY=

# Referensi Script Properties Google Apps Script (atur di Apps Script > Project Settings > Script Properties, BUKAN di file ini):
# - SHEET_ID               : ID Google Sheet "Temu Waktu Gift DB" (opsional bila container-bound, disarankan tetap diisi)
# - DRIVE_ROOT_FOLDER_ID   : ID folder root "Temu Waktu Gift" di Google Drive (opsional pada Fase 0; dibuat otomatis bila kosong)
# - HMAC_SECRET            : (Fase 1+) rahasia acak >= 32 byte untuk token & hash password
# - ADMIN_SECRET           : (Fase 2+/3) rahasia acak >= 32 byte untuk tanda tangan admin
# - TURNSTILE_SECRET       : (Fase 2+) rahasia verifikasi Cloudflare Turnstile
# - SPIKE_SECRET           : (Khusus Fase 0) kunci sementara untuk endpoint spike_upload & spike_cleanup; HAPUS setelah Fase 0 selesai
```

- [ ] **Step 5: Verifikasi build frontend awal**

Jalankan:
```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
npm run lint && npx tsc --noEmit && npm run build
ls -la out/ out/g/ out/preview/ out/kelola/ out/lacak/
```
Pastikan `out/g/index.html`, `out/preview/index.html`, `out/kelola/index.html`, `out/lacak/index.html`, `out/_redirects`, dan `out/_headers` semuanya terbentuk bersih.

- [ ] **Step 6: Commit frontend bootstrap**

```bash
export GIT_CONFIG_NOSYSTEM=1
git add package.json package-lock.json tsconfig.json next.config.ts postcss.config.mjs eslint.config.mjs .env.example public/ lib/ app/
git commit -m "feat(fase-0): bootstrap frontend Next.js static export dan klien API"
```

---

### Task 4: Inisialisasi `apps-script/` (`clasp` v3 + TypeScript + `esbuild` + Vitest)

**Files:**
- Create: `apps-script/package.json`
- Create: `apps-script/tsconfig.json`
- Create: `apps-script/vitest.config.ts`
- Create: `apps-script/build.mjs`
- Create: `apps-script/appsscript.json`
- Create: `apps-script/.clasp.json` (lokal, gitignored — JANGAN di-commit)
- Create: `apps-script/.clasp.json.example`

**Interfaces:**
- Produces: Build pipeline `npm run build` di `apps-script/` yang menghasilkan `apps-script/dist/Code.js` (IIFE dengan fungsi global `doGet`, `doPost`, `setupDatabase`) + `apps-script/dist/appsscript.json`, siap didorong dengan `clasp push` (`rootDir: "dist"`), serta runner `npm run test` (Vitest) dan `npm run typecheck`.

- [ ] **Step 1: Buat `apps-script/package.json` dan pasang devDependencies**

```json
{
  "name": "temu-waktu-gift-apps-script",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "node build.mjs",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "push": "npm run build && clasp push"
  }
}
```
Pasang devDependencies di `apps-script/`:
```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
cd apps-script && npm install -D typescript @types/google-apps-script vitest esbuild
```

- [ ] **Step 2: Tulis `apps-script/tsconfig.json`, `apps-script/vitest.config.ts`, dan `apps-script/build.mjs`**

`apps-script/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2020"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "types": ["google-apps-script"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts"]
}
```

`apps-script/vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
```

`apps-script/build.mjs`:
```js
import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const distDir = resolve("dist");
mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: ["src/Code.ts"],
  bundle: true,
  format: "iife",
  globalName: "__TemuWaktuApp",
  target: "es2020",
  outfile: resolve(distDir, "Code.js"),
  banner: {
    js: "// Bundled by esbuild for Google Apps Script V8. Edit src/*.ts, not dist/Code.js.",
  },
  footer: {
    js: [
      "function doGet(e) { return __TemuWaktuApp.doGet(e); }",
      "function doPost(e) { return __TemuWaktuApp.doPost(e); }",
      "function setupDatabase() { return __TemuWaktuApp.setupDatabase(); }",
    ].join("\n"),
  },
});

copyFileSync(resolve("appsscript.json"), resolve(distDir, "appsscript.json"));
console.log("Apps Script build selesai -> dist/Code.js & dist/appsscript.json");
```

- [ ] **Step 3: Tulis `apps-script/appsscript.json`, `apps-script/.clasp.json.example`, dan `apps-script/.clasp.json` lokal**

`apps-script/appsscript.json`:
```json
{
  "timeZone": "Asia/Jakarta",
  "dependencies": {
    "enabledAdvancedServices": [
      {
        "userSymbol": "Drive",
        "version": "v2",
        "serviceId": "drive"
      }
    ]
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE_ANONYMOUS"
  }
}
```

`apps-script/.clasp.json.example`:
```json
{
  "scriptId": "GANTI_DENGAN_SCRIPT_ID_APPS_SCRIPT",
  "rootDir": "dist"
}
```

`apps-script/.clasp.json` (lokal saja, diisi `scriptId` milik pemilik yang diberikan pada sesi ini; verifikasi `git check-ignore apps-script/.clasp.json` mengembalikan path tersebut):
```json
{
  "scriptId": "<SCRIPT_ID_LOKAL_TIDAK_DICOMMIT>",
  "rootDir": "dist"
}
```

---

### Task 5: Logika Murni `apps-script/src/core/` + Unit Test Vitest (TDD)

**Files:**
- Create: `apps-script/src/core/schema.ts`
- Create: `apps-script/src/core/envelope.ts`
- Test: `apps-script/tests/schema.test.ts`
- Test: `apps-script/tests/envelope.test.ts`

**Interfaces:**
- Produces (`src/core/schema.ts`):
  - `SHEET_SCHEMAS`: definisi lengkap 8 tab (`Templates`, `Orders`, `Gifts`, `Assets`, `Music`, `Reports`, `Settings`, `Audit`) beserta header persis sesuai `docs/ARCHITECTURE.md` §4
  - `DEFAULT_TEMPLATES_ROWS`: 3 baris template awal (`birthday-story`, `anniversary`, `greeting-lite`)
  - `DEFAULT_SETTINGS_ROWS`: 8 baris pengaturan default (`price_idr`, `active_days`, `draft_days`, `grace_days`, `admin_wa`, `qris_url`, `pay_instructions`, `terms_version`)
  - `inspectHeaderRow(expected: readonly string[], actual: readonly unknown[]): HeaderInspectionResult`
  - `shouldSeedDefaultRows(lastRow: number): boolean`
- Produces (`src/core/envelope.ts`):
  - `API_ERROR_CODES`, `ApiErrorCode`, `ApiResponse<T>`
  - `okResponse<T>(data: T): ApiResponse<T>`
  - `errorResponse(code: ApiErrorCode, message: string): ApiResponse<never>`
  - `parseJsonBody(raw: string | null | undefined): ParseBodyResult`
  - `validateSpikeUploadPayload(input: Record<string, unknown>): SpikeUploadValidationResult`

- [ ] **Step 1: Tulis unit test gagal (`tests/schema.test.ts` dan `tests/envelope.test.ts`)**

`apps-script/tests/schema.test.ts` menguji:
- Tepat 8 tab terdaftar dengan urutan nama sesuai `ARCHITECTURE.md` §4 (`Templates`, `Orders`, `Gifts`, `Assets`, `Music`, `Reports`, `Settings`, `Audit`).
- Jumlah & nama kolom tiap tab cocok dengan spesifikasi (termasuk kolom `kind` pada `Assets` dan 18 kolom pada `Orders`, 14 kolom pada `Gifts`).
- `inspectHeaderRow`:
  - mengembalikan `status: 'empty'` bila baris header kosong,
  - mengembalikan `status: 'match'` bila seluruh kolom cocok (termasuk mengabaikan spasi kosong di ujung kanan sel Sheets),
  - mengembalikan `status: 'mismatch'` dengan daftar `missing` dan `extra` bila tab dari build lama memiliki header berbeda.
- `shouldSeedDefaultRows(0)` dan `shouldSeedDefaultRows(1)` bernilai `true`; `shouldSeedDefaultRows(2)` bernilai `false` (idempoten, tidak menimpa data yang sudah ada).
- `DEFAULT_TEMPLATES_ROWS` berisi 3 template (`birthday-story`, `anniversary`, `greeting-lite`) dan panjang setiap baris cocok dengan jumlah header `Templates`.
- `DEFAULT_SETTINGS_ROWS` berisi seluruh 8 kunci pengaturan dan panjang setiap baris = 2.

`apps-script/tests/envelope.test.ts` menguji:
- `okResponse` dan `errorResponse` menghasilkan amplop `{ ok: true, data }` dan `{ ok: false, error: { code, message } }`.
- `parseJsonBody` menolak string kosong, JSON rusak, dan JSON non-objek (array/string/angka) dengan kode `INVALID_INPUT`, dan menerima objek JSON valid.
- `validateSpikeUploadPayload`:
  - menolak `mime` di luar `image/jpeg`, `image/png`, `image/webp`,
  - menolak `dataBase64` kosong atau melebihi batas ukuran (mis. > 2.5 MB decoded untuk uji spike),
  - menolak `filename` kosong dan menormalkan karakter berbahaya (`../`, dsb.),
  - menerima payload base64 valid beserta estimasi ukuran byte.

- [ ] **Step 2: Jalankan Vitest dan pastikan merah (gagal karena modul belum dibuat)**

```bash
cd apps-script && npm run test
```
Expected: FAIL (cannot find module `../src/core/schema` / `../src/core/envelope`).

- [ ] **Step 3: Implementasikan `apps-script/src/core/schema.ts` dan `apps-script/src/core/envelope.ts`**

Tulis implementasi murni tanpa ketergantungan global Google Apps Script.

- [ ] **Step 4: Jalankan Vitest & typecheck dan pastikan seluruh tes hijau**

```bash
cd apps-script && npm run typecheck && npm run test
```
Expected: PASS seluruh test case.

---

### Task 6: Implementasi `sheets.ts`, `drive.ts`, dan `Code.ts` untuk `setupDatabase()` & Endpoint `ping`/Spike

**Files:**
- Create: `apps-script/src/sheets.ts`
- Create: `apps-script/src/drive.ts`
- Create: `apps-script/src/Code.ts`

**Interfaces:**
- Consumes: `SHEET_SCHEMAS`, `DEFAULT_TEMPLATES_ROWS`, `DEFAULT_SETTINGS_ROWS`, `inspectHeaderRow`, `shouldSeedDefaultRows` dari `./core/schema`; `okResponse`, `errorResponse`, `parseJsonBody`, `validateSpikeUploadPayload` dari `./core/envelope`.
- Produces:
  - `setupDatabase()`: fungsi idempoten yang dapat dijalankan dari editor Apps Script untuk membuat/memverifikasi 8 tab + header dan mengisi seed default `Templates` + `Settings` bila masih kosong.
  - `doGet(e)`: menangani `GET ?action=ping` (atau default GET) -> JSON amplop `{ ok: true, data }`.
  - `doPost(e)`: menangani `POST` `text/plain;charset=utf-8` berisi JSON `{ action, ... }` untuk `ping`, `spike_latency`, `spike_upload`, `spike_cleanup`.

- [ ] **Step 1: Implementasikan `apps-script/src/sheets.ts`**

- `getSpreadsheet()`: membaca `PropertiesService.getScriptProperties().getProperty("SHEET_ID")`; bila ada, buka via `SpreadsheetApp.openById(sheetId)`; bila kosong, fallback ke `SpreadsheetApp.getActiveSpreadsheet()`.
- `setupDatabase()`:
  - Membungkus seluruh operasi tulis dengan `LockService.getScriptLock().tryLock(15000)` (lemparkan error jelas bila kunci gagal diperoleh, selalu `releaseLock()` di `finally`).
  - Memeriksa semua 8 tab dari `SHEET_SCHEMAS`:
    - Jika tab belum ada -> `insertSheet(name)`, tulis header baris 1 dalam satu batch `setValues([headers])`, `setFrozenRows(1)`.
    - Jika tab sudah ada -> baca baris 1 batch (`getRange(1, 1, 1, maxCols).getValues()[0]`), jalankan `inspectHeaderRow`:
      - Jika `'empty'` -> tulis header baris 1 + `setFrozenRows(1)`.
      - Jika `'match'` -> biarkan utuh, catat status `'verified'`.
      - Jika `'mismatch'` -> **JANGAN** hapus/timpa data lama; catat detail `missing`/`extra` dalam ringkasan agar pemilik bisa meninjau tab warisan dengan aman.
  - Untuk tab `Templates` dan `Settings`: hanya jika header valid (`created` atau `verified`) dan `shouldSeedDefaultRows(sheet.getLastRow())` bernilai `true`, tulis baris seed default dalam satu batch `setValues(rows)`.
  - Catat pula daftar `extraTabs` (tab lain di spreadsheet yang tidak termasuk 8 tab resmi) tanpa menyentuhnya.
  - Log hasil terstruktur ke `Logger.log(JSON.stringify(report, null, 2))` dan kembalikan objek `report`.
- `measureSheetReadForSpike()`: membaca baris tab `Templates` dan jumlah baris `Gifts` dalam batch untuk menyimulasikan beban baca ringan mirip `getGift` pada Spike (c).

- [ ] **Step 2: Implementasikan `apps-script/src/drive.ts`**

- `getOrCreateSpikeFolder()`: memakai `DRIVE_ROOT_FOLDER_ID` dari Script Properties bila ada (atau membuat/menemukan folder `"Temu Waktu Gift"` di Drive root), lalu menemukan/membuat subfolder `"_spike"`.
- `saveSpikePhoto(params)`:
  - Batasi maksimal 20 file aktif di folder `_spike` (mencegah penumpukan).
  - Decode base64 dengan `Utilities.base64Decode(dataBase64)` -> `Utilities.newBlob(bytes, mime, safeFilename)`.
  - Simpan ke folder `_spike`, atur berbagi `DriveApp.Access.ANYONE_WITH_LINK`, `DriveApp.Permission.VIEW`.
  - Kembalikan `{ fileId, filename, mime, sizeBytes, thumbnailUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1600" }`.
- `cleanupSpikeFiles(fileIds?)`:
  - Jika `fileIds` diberikan, hapus hanya file yang benar-benar berada di dalam folder `_spike` (cegah penghapusan file Drive lain di luar folder spike!).
  - Jika `fileIds` kosong, hapus seluruh file di folder `_spike`.
  - Pemghapusan permanen menggunakan Drive Advanced Service `Drive.Files.remove(fileId)` (memverifikasi konfigurasi Advanced Service `Drive` v2 di `appsscript.json`).

- [ ] **Step 3: Implementasikan `apps-script/src/Code.ts`**

- Variabel tingkat modul `let containerWarm = false;` untuk menandai indikasi cold start vs warm start pada `spike_latency`.
- Helper `jsonOutput(payload)` -> `ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON)`.
- Helper `verifySpikeKey(inputKey)`: membaca `SPIKE_SECRET` dari `PropertiesService.getScriptProperties()`; jika kosong/belum diatur atau tidak sama dengan `inputKey` (perbandingan panjang & byte konstan), kembalikan `false` -> respons `FORBIDDEN`.
- `doGet(e)`: mendukung `action=ping` (atau tanpa parameter) -> `okResponse({ status: "ok", service: "temu-waktu-gift", phase: 0, method: "GET", timestamp, serverMs })`.
- `doPost(e)`:
  - Parse `e?.postData?.contents` via `parseJsonBody`.
  - Route berdasarkan `action`:
    - `ping` -> `okResponse(...)`
    - `spike_latency` -> baca ringan via `measureSheetReadForSpike()`, tandai `coldStartHint = !containerWarm`, lalu set `containerWarm = true`.
    - `spike_upload` -> verifikasi `verifySpikeKey`, validasi via `validateSpikeUploadPayload`, simpan via `saveSpikePhoto`.
    - `spike_cleanup` -> verifikasi `verifySpikeKey`, hapus via `cleanupSpikeFiles`.
    - Lainnya -> `errorResponse("INVALID_INPUT", "Action tidak dikenali pada Fase 0.")`.
  - Tangkap error tak terduga dengan `try/catch` dan kembalikan `errorResponse("INTERNAL", ...)` (tanpa membocorkan rahasia).

- [ ] **Step 4: Build, typecheck, dan jalankan seluruh tes `apps-script/`**

```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
cd apps-script && npm run typecheck && npm run test && npm run build
ls -la dist/
```
Verifikasi `dist/Code.js` memuat `function doGet(e)`, `function doPost(e)`, `function setupDatabase()` dan `dist/appsscript.json` identik dengan `appsscript.json`.

- [ ] **Step 5: Verifikasi `.clasp.json` tidak terlacak git & commit `apps-script/`**

```bash
export GIT_CONFIG_NOSYSTEM=1
git status -sb
git add apps-script/package.json apps-script/package-lock.json apps-script/tsconfig.json apps-script/vitest.config.ts apps-script/build.mjs apps-script/appsscript.json apps-script/.clasp.json.example apps-script/src/ apps-script/tests/
git commit -m "feat(fase-0): inisialisasi apps-script clasp v3, setupDatabase, dan endpoint ping/spike"
```

---

### Task 7: Push & Deploy Apps Script, Jalankan `setupDatabase()`, dan Siapkan Preview Cloudflare Pages

**Files:**
- Remote: Google Apps Script (`scriptId` dari `apps-script/.clasp.json` lokal), Google Sheet (`SHEET_ID` pemilik di Script Properties), Cloudflare Pages preview.

- [ ] **Step 1: Konfirmasi eksplisit ke pemilik sebelum `clasp push` pertama kali**

BERHENTI sejenak dan konfirmasi ke pemilik bahwa `apps-script/dist/Code.js` dan `apps-script/dist/appsscript.json` siap di-`clasp push --force` dan akan menimpa kode Apps Script lama pada `scriptId` lokal pemilik.

- [ ] **Step 2: Jalankan `clasp push --force` setelah konfirmasi**

```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
cd apps-script && npm run build && clasp push --force
```

- [ ] **Step 3: Instruksi penyiapan Script Properties, `setupDatabase()`, dan Deploy Web App**

Bila `clasp create-deployment` berhasil dari CLI, jalankan atau berikan panduan singkat bagi pemilik di Apps Script Editor (`https://script.google.com/d/<SCRIPT_ID>/edit`):
1. Buka **Project Settings → Script Properties**, tambahkan:
   - `SHEET_ID` = ID Google Sheet milik pemilik
   - `SPIKE_SECRET` = string acak sementara untuk uji Fase 0 (mis. dibuat sendiri, akan dihapus setelah Fase 0 selesai).
2. Di Editor Apps Script, pilih fungsi `setupDatabase` lalu klik **Run** (sekalian memberi izin OAuth pertama kali untuk Google Sheets & Drive Advanced Service). Periksa **Execution Log** untuk memastikan 8 tab terbuat/terverifikasi (serta lihat apakah ada tab lama yang bentrok header atau berstatus `extraTabs`).
3. Klik **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Salin URL `/exec`.
4. Uji awal `GET <URL_EXEC>?action=ping` dan `POST <URL_EXEC>` dari terminal (`curl`) untuk memastikan endpoint hidup sebelum uji browser.

- [ ] **Step 4: Deploy frontend statis (`out/`) ke Cloudflare Pages preview**

Berikan langkah jelas kepada pemilik (karena `wrangler` dan `git remote` belum terkonfigurasi di workspace lokal):
- Atur `NEXT_PUBLIC_API_URL=<URL_EXEC>` pada environment Cloudflare Pages (atau build lokal dengan `.env.local` lalu unggah folder `out/` via Direct Upload / Cloudflare Pages dashboard / Git preview branch).
- Catat URL preview `https://<nama>.pages.dev`.

---

### Task 8: Eksekusi 5 Uji Spike Teknis & Pencatatan di `docs/DECISIONS.md`

**Files:**
- Modify: `docs/DECISIONS.md`

- [ ] **Step 1: Jalankan Spike (a) — CORS dari Cloudflare Pages preview ke `/exec`**

Buka URL preview Cloudflare Pages di browser, klik **Uji Ping & CORS (Spike a)** dan periksa DevTools/Console:
- Apakah `POST` dengan `Content-Type: text/plain;charset=utf-8` berhasil tanpa preflight `OPTIONS` dan mengembalikan `{ ok: true }`?
- Apakah `public/_headers` (CSP) tidak memblokir redirect ke `script.googleusercontent.com`?

- [ ] **Step 2: Jalankan Spike (b) — `spike_upload` base64 ~500 KB × 12 berurutan**

Masukkan `SPIKE_SECRET` pada panel uji di halaman preview, jalankan **Uji Unggah 500 KB × 12 Berurutan**:
- Catat ukuran mentah & base64 per file, jumlah sukses/gagal, waktu tiap upload, total waktu 12 foto, serta batas ukuran body yang masih aman.
- Simpan satu `fileId` hasil upload untuk dipakai pada Spike (e).

- [ ] **Step 3: Jalankan Spike (c) — Latensi dingin vs hangat**

Jalankan **Uji Latensi Dingin/Hangat**:
- Catat 1 panggilan dingin (`coldStartHint: true`, setelah jeda idle / deploy baru) dan 5 panggilan hangat berurutan (`coldStartHint: false`): `clientMs`, `serverMs`, `sheetReadMs`.

- [ ] **Step 4: Jalankan Spike (d) — `_redirects` & `trailingSlash`**

Buka langsung (tanpa klik internal, hard reload) URL:
- `https://<preview>.pages.dev/g/uji-spike-123`
- `https://<preview>.pages.dev/g/uji-spike-123/`
Verifikasi HTTP 200, tidak ada 404 atau redirect loop, halaman `/g` membaca slug `uji-spike-123` dengan benar, dan header respons mengandung `X-Robots-Tag: noindex, nofollow`.

- [ ] **Step 5: Jalankan Spike (e) — `thumbnail?id=` di WhatsApp in-app browser (uji manual di HP oleh pemilik)**

Instruksikan pemilik:
- Kirim tautan `https://<preview>.pages.dev/g/uji-spike-123?img=<fileId>` ke chat WhatsApp pribadi di HP, lalu buka di **WhatsApp in-app browser** (Android dan/atau iOS).
- Verifikasi gambar `https://drive.google.com/thumbnail?id=<fileId>&sz=w1600` tampil normal (status `onLoad` sukses, tidak pecah, tidak diminta login Google).
- Setelah hasil terkonfirmasi, klik **Hapus File Spike** (`spike_cleanup`) untuk memverifikasi `Drive.Files.remove` menghapus permanen file di folder `_spike`, lalu hapus `SPIKE_SECRET` dari Script Properties.

- [ ] **Step 6: Catat seluruh hasil nyata Spike (a)–(e) dan keputusan final di `docs/DECISIONS.md`**

Catat angka terukur nyata (bukan perkiraan), tanggal uji, keputusan final `trailingSlash: true` (menutup Catatan Ambiguitas #2), keputusan `esbuild` untuk `clasp` v3.4.1, serta penilaian kelayakan arsitektur biaya nol.
**Gerbang arsitektur:** bila salah satu spike (a)–(e) gagal atau tidak layak, **BERHENTI** di sini dan rundingkan arsitektur sebelum lanjut ke Task 9.

---

### Task 9: Verifikasi Akhir, Penutup Cabang, dan Handoff Fase 0

**Files:**
- Create: `docs/handoff/fase-0.md`

- [ ] **Step 1: Jalankan gerbang verifikasi lengkap (`verification-before-completion`)**

Jalankan perintah berikut dan tampilkan seluruh keluarannya secara lengkap tanpa dipadatkan:
```bash
export PATH="/data/user/0/com.agy/files/usr/bin:$PATH"
export HOME="/data/user/0/com.agy/files"
npm run lint && npx tsc --noEmit && npm run build
cd apps-script && npm run typecheck && npm run test && npm run build
```

- [ ] **Step 2: Jalankan `finishing-a-development-branch`**

Tampilkan opsi penyelesaian branch kepada pemilik (jangan merge atau git push sendiri).

- [ ] **Step 3: Baca dan jalankan skill `handoff`**

Baca `/data/user/0/com.agy/files/.gemini/config/plugins/mattpocock-skills/skills/handoff/SKILL.md` dan tulis ringkasan lengkap ke `docs/handoff/fase-0.md`.

- [ ] **Step 4: Sampaikan laporan penutup Fase 0 lengkap (format a–f)**

Laporkan secara lengkap (tidak dipadatkan): (a) selesai, (b) diuji + hasil, (c) belum bisa diuji, (d) keputusan baru -> `docs/DECISIONS.md`, (e) penyimpangan dari dokumen, (f) konflik antara skill dan dokumen.
