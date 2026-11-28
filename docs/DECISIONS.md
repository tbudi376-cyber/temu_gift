# Keputusan Teknis — Temu Waktu Gift

## Catatan Ambiguitas Awal Antar Dokumen (Pra-Fase 0)

Dicatat sebelum memasuki Fase 0 agar menjadi acuan saat implementasi dan spike, tanpa membuka ulang keputusan terkunci di `docs/PRD.md` §2.

### 1. Referensi `seed.sql` di `docs/TEMPLATES.md` §5 vs `setupDatabase()` di Apps Script
- **Temuan:** `docs/TEMPLATES.md` §5 (baris 139) menyebut bahwa setiap template menyertakan `demoContent` yang dipakai oleh `/demo/[templateId]`, katalog, dan `seed.sql`.
- **Ketidaksesuaian:** Arsitektur biaya nol (`docs/ARCHITECTURE.md` §2, §4 dan `docs/ANTIGRAVITY_PROMPTS.md` Fase 0) tidak memakai database SQL; penyimpanan memakai Google Sheets dan inisialisasi tab + data awal (`Templates` dan `Settings`) dilakukan oleh fungsi `setupDatabase()` di Google Apps Script.
- **Ketetapan sementara:** Abaikan referensi `seed.sql`; gunakan `setupDatabase()` di Apps Script untuk mengisi tab `Templates` dan `Settings`, sementara `demoContent` tetap berada di kode frontend untuk `/demo/[templateId]` dan katalog.

### 2. Pengaturan `trailingSlash` di `next.config.ts` vs Rewrite `public/_redirects`
- **Temuan:** `docs/ARCHITECTURE.md` §3 dan §8 mendefinisikan `output: 'export'` dan rewrite Cloudflare Pages `public/_redirects` berupa `/g/* -> /g/index.html`, `/preview/* -> /preview/index.html`, `/kelola/* -> /kelola/index.html`, dan `/lacak/* -> /lacak/index.html`, dengan catatan eksplisit untuk menguji `trailingSlash` pada Spike Fase 0.
- **Risiko:** Di Next.js `output: 'export'`, tanpa `trailingSlash: true`, rute seperti `/g` biasanya menghasilkan `out/g.html` alih-alih `out/g/index.html`, sehingga target rewrite `/g/index.html` bisa gagal atau menghasilkan 404 di Cloudflare Pages.
- **Tindak lanjut:** Wajib diuji dan dikunci hasilnya pada **Spike Fase 0** (butir d), lalu catat konfigurasi final `trailingSlash` dan `public/_redirects` di dokumen ini.

### 3. Potensi Bentrok Rute `/pesan/sukses` dengan `/pesan/[templateId]` (Fase 2)
- **Temuan:** `docs/ANTIGRAVITY_PROMPTS.md` Fase 2 (butir 3) meminta halaman `/pesan/[templateId]` dan `/pesan/sukses`, sedangkan `docs/ARCHITECTURE.md` §3 dan §8 mencatat `/pesan/[templateId]` memakai `generateStaticParams` (untuk 3 ID template: `birthday-story`, `anniversary`, `greeting-lite`).
- **Risiko:** Di Next.js App Router, segmen statis `app/pesan/sukses/page.tsx` sejajar dengan `app/pesan/[templateId]/page.tsx` secara umum lebih diprioritaskan oleh router, namun tetap perlu dipastikan kompatibilitasnya pada `output: 'export'` dan tidak boleh ada `templateId` bernilai `sukses`.
- **Tindak lanjut:** Pada **Fase 2**, verifikasi saat `npm run build` bahwa `out/pesan/sukses` (atau `out/pesan/sukses.html`) dan ketiga rute `out/pesan/{birthday-story,anniversary,greeting-lite}` ter-export dengan benar tanpa konflik, serta pastikan validasi `templateId` menolak nilai di luar 3 template resmi.
