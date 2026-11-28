# Temu Waktu Gift — Paket Dokumentasi

Lini gift digital berbasis link di bawah brand **Temu Waktu**. Pembeli mengisi form (tanpa akun), membayar satu paket, admin menyetujui, lalu link pribadi aktif selama 1 tahun.

## Isi paket

| Berkas | Untuk apa |
|---|---|
| `PRD.md` | Apa yang dibangun dan kenapa: tujuan, keputusan terkunci, alur, kebutuhan fungsional (FR-x), non-fungsional, biaya, risiko, fase, hal terbuka |
| `ARCHITECTURE.md` | Bagaimana dibangun: stack nol biaya, skema Google Sheets/Drive, API Apps Script, mesin status, admin via Sheet, keamanan, cron, jalur pindah |
| `TEMPLATES.md` | Tiga template (dari dua repo lama + satu baru), skema konten per scene, preset tema, aturan konten demo, checklist sanitasi |
| `ANTIGRAVITY_PROMPTS.md` | `AGENTS.md`, persiapan manual, prompt per fase 0–5 dengan kriteria penerimaan, prompt audit |
| `SKILLS_WORKFLOW.md` | Cara memakai skill superpowers, mattpocock, impeccable: aturan prioritas, pemetaan per fase, blok tambahan `AGENTS.md`, pesan siap pakai |

## Urutan membaca
1. `PRD.md` §1–2 (ringkasan + keputusan) → 2. `TEMPLATES.md` → 3. `ARCHITECTURE.md` → 4. `SKILLS_WORKFLOW.md` dan `ANTIGRAVITY_PROMPTS.md` saat mulai build.

## Log keputusan (ringkas)

| Topik | Keputusan |
|---|---|
| Pembuatan gift | Hybrid: form pembeli tanpa akun, admin verifikasi dan aktifkan |
| Monetisasi | Dijual; satu paket Rp25.000–50.000 (final belum ditetapkan); sekali bayar per link |
| Masa aktif | 1 tahun |
| Kustomisasi | Isi + tema preset; urutan scene tetap |
| Template | Birthday Story, Anniversary, Greeting Lite |
| Stack | **Biaya nol:** Next.js static export (Cloudflare Pages) + Apps Script API + Google Sheets (DB) + Google Drive (foto); admin = Sheet + menu Apps Script; lapisan `api` bisa ditukar |
| Musik | Library bebas royalti + embed Spotify/YouTube; tanpa upload MP3 |
| Link/privasi | URL acak, custom slug, password opsional, noindex, hapus dari admin |
| Moderasi | Tinjau manual sebelum aktif + syarat + laporan + privasi |
| Brand | Temu Waktu payung; repo/backend terpisah dari Undangan; subdomain |
| Rilis | Penuh, ±6–8 minggu |

## Temuan yang perlu diperhatikan sebelum mulai
1. **Mengapa bukan Vercel + Supabase:** Vercel Hobby hanya untuk non-komersial dan Supabase Free menjeda proyek tidak aktif, sehingga produk berbayar akan kena ± US$45/bulan. Struktur nol biaya menghindarinya (PRD §7).
2. **Trade-off struktur nol biaya:** kuota/latensi Apps Script (30 eksekusi simultan), foto Drive yang bisa dibuka oleh pemegang ID file, dan Sheet sebagai satu-satunya database. **Fase 0 adalah spike**; jika hasilnya buruk, rundingkan arsitektur sebelum lanjut (ARCHITECTURE §6, §12).
3. **Repo lama dapat di-clone tanpa login**, artinya publik. Cek isinya (TEMPLATES.md §6).
4. **Aset karakter pihak lain** dan lagu pribadi di repo lama tidak boleh dibawa ke produk berbayar.
5. **Syarat Layanan dan Kebijakan Privasi** perlu ditinjau ahli hukum; dokumen ini hanya memberi kerangka. Syarat layanan Cloudflare (penggunaan komersial) juga perlu kamu baca sendiri.

## Hal yang masih terbuka
Harga final dan harga perpanjangan · jam kerja per minggu (untuk mengunci jadwal) · sub-nama lini dan nama subdomain · sumber dan lisensi musik · konten demo fiktif dan aset visual orisinal · tinjauan hukum · hasil spike Fase 0 dan uji beban.
