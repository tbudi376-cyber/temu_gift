# PRD — Temu Waktu Gift

Versi 1.0 · Oktober 2026 · Bahasa: Indonesia
Dokumen pendamping: `ARCHITECTURE.md`, `TEMPLATES.md`, `ANTIGRAVITY_PROMPTS.md`

---

## 1. Ringkasan

**Temu Waktu Gift** adalah lini produk kedua di bawah brand **Temu Waktu** (lini pertama: Undangan Digital). Pembeli memilih template, mengisi konten (teks, foto, kuis, musik), membayar satu paket harga tetap, lalu mendapat **satu link pribadi** untuk dikirim ke penerima sebagai kejutan: ulang tahun, anniversary, atau ucapan lain.

Produk ini lahir dari dua gift pribadi yang sudah dibuat pemilik: `birthday-gift` (Next.js, 5 step) dan `anniversary-surprise` (HTML + GSAP, 8 section). Keduanya saat ini **hardcode konten di dalam kode**. Inti pekerjaan PRD ini adalah memisahkan konten dari scene, sehingga satu mesin render bisa melayani banyak gift lewat data (`gift.json`).

### Tujuan
1. Menjual gift digital personal dengan harga Rp25.000–50.000 per link, tanpa pembeli perlu membuat akun.
2. Menjaga pekerjaan admin ringan: verifikasi pembayaran + tinjau isi + klik aktifkan.
3. Menyiapkan struktur data dan form yang bisa dibuka menjadi self-serve penuh (akun + payment gateway) di masa depan tanpa bongkar ulang.

### Bukan tujuan (v1)
Payment gateway otomatis, akun/login pembeli, susun ulang scene, upload MP3 bebas, multi-bahasa, marketplace template pihak ketiga, notifikasi saat gift dibuka, moderasi otomatis.

---

## 2. Keputusan terkunci

| # | Topik | Keputusan |
|---|---|---|
| 1 | Model pembuatan | Hybrid: pembeli mengisi form sendiri tanpa akun; admin memverifikasi dan mengaktifkan. Form pembeli = form admin |
| 2 | Monetisasi | Dijual, sekali bayar per link |
| 3 | Paket | **Satu paket** (tanpa tier). Kisaran harga Rp25.000–50.000 (angka final belum ditetapkan, disimpan sebagai pengaturan) |
| 4 | Masa aktif | 1 tahun sejak aktivasi |
| 5 | Kustomisasi | Isi + tema preset. Urutan scene tetap per template |
| 6 | Template awal | 3: Birthday Story, Anniversary, Greeting Lite (ucapan umum) |
| 7 | Stack | **Biaya nol:** Next.js static export di Cloudflare Pages + Google Apps Script (API) + Google Sheets (database) + Google Drive (foto). Semua panggilan data lewat lapisan `api` yang bisa ditukar ke Supabase/Cloudflare D1+R2 nanti |
| 7a | Panel admin | Google Sheet dengan menu Apps Script (tanpa web admin di v1) |
| 8 | Musik | Library lagu bebas royalti bawaan + embed Spotify/YouTube. Tanpa upload MP3 bebas |
| 9 | Link & privasi | URL acak default, custom slug, password opsional, `noindex`, tombol hapus di admin |
| 10 | Alur order | Form tanpa akun → kode order → bayar manual (QRIS/transfer) → admin verifikasi + tinjau → aktif |
| 11 | Moderasi | Tinjau manual saat aktivasi + ketentuan layanan + tombol laporan + kebijakan privasi singkat |
| 12 | Brand | Temu Waktu sebagai brand payung; repo dan backend terpisah dari lini Undangan |
| 13 | Domain | Subdomain dari domain Temu Waktu yang sudah ada |
| 14 | Rilis | Penuh: semua fase selesai sebelum rilis (perkiraan 6–8 minggu) |

### Isi paket (default, bisa diubah)
Masa aktif 1 tahun · sampai 12 foto · musik library + embed · password opsional · custom slug · penghitung dibuka · credit kecil "Dibuat dengan Temu Waktu" di akhir gift.

> Sub-nama lini ("Temu Waktu Gift") hanya usulan kerja, belum diputuskan.

---

## 3. Pengguna

| Peran | Siapa | Kebutuhan utama |
|---|---|---|
| **Pembeli** | Orang yang ingin memberi kejutan (pasangan, teman, keluarga) | Cepat, tidak ribet, hasil terlihat personal dan rapi di HP |
| **Penerima** | Orang yang membuka link | Pengalaman emosional, ringan dibuka dari WhatsApp, tidak perlu install apa pun |
| **Admin** | Pemilik (satu orang) | Verifikasi cepat, aman dari konten bermasalah, kontrol penuh atas data |

---

## 4. Alur utama

### 4.1 Pembeli
1. Buka landing → lihat katalog → coba **demo** tiap template (konten fiktif).
2. Pilih template → **form order** bertahap (tanpa akun): data penerima & pengirim, isi scene, upload foto, pilih tema, pilih musik, password (opsional), custom slug (opsional), kontak WhatsApp pembeli.
3. Kirim form → dapat **kode order** (`TW-XXXXXXXX`) dan **tautan kelola rahasia** (berisi token). Status: `awaiting_payment`.
4. Lihat **preview ber-watermark** lewat tautan kelola; boleh edit selama belum diaktifkan.
5. Bayar manual (QRIS/transfer) → upload bukti bayar. Status: `in_review`.
6. Admin menyetujui → status `active`, pembeli menerima link final (via WhatsApp dari admin).
7. Pembeli membagikan link ke penerima. Bisa melacak status lewat halaman `/lacak`.

### 4.2 Penerima
Buka link → (jika ada password: layar unlock) → pengalaman scene berurutan → akhir gift dengan credit kecil. Jika link kedaluwarsa atau ditangguhkan, tampil halaman informatif.

### 4.3 Admin
Login → daftar order → buka order → lihat bukti bayar + preview isi → **Setujui** / **Tolak (dengan alasan)** → link aktif. Fitur lain: perpanjang, tangguhkan, hapus, kelola library musik, atur harga/QRIS/nomor WA, lihat laporan.

---

## 5. Kebutuhan fungsional

Notasi: **FR-x** = kebutuhan, **AC** = kriteria penerimaan.

### Modul A — Landing & katalog
- **FR-A1** Landing: hero, cara kerja (3 langkah), katalog 3 template, harga (satu paket), FAQ, footer (syarat, privasi, kontak WhatsApp).
- **FR-A2** Halaman demo per template memakai **konten fiktif** yang sama sekali bukan data orang sungguhan.
- **FR-A3** Harga ditampilkan dari pengaturan, bukan hardcode.
- AC: skor navigasi mobile baik (menu hamburger ada), semua halaman publik di atas bisa diindeks mesin pencari; halaman gift/preview/admin **tidak**.

### Modul B — Form order (tanpa akun)
- **FR-B1** Form bertahap, dihasilkan dari definisi field per template (satu sumber kebenaran, dipakai juga oleh admin).
- **FR-B2** Validasi di klien dan **ulang di server** (batas panjang teks, jumlah foto, format).
- **FR-B3** Upload foto: kompres di sisi klien sebelum upload, maksimal 12 foto per order, batas ukuran dan tipe file (JPEG/PNG/WebP) ditegakkan di Apps Script (validasi ulang di sisi server).
- **FR-B4** Pilih tema dari preset; pilih musik (library atau embed link yang divalidasi host-nya) atau tanpa musik.
- **FR-B5** Password opsional (disimpan sebagai hash); custom slug opsional dengan validasi pola dan ketersediaan.
- **FR-B6** Setelah kirim: kode order + tautan kelola rahasia ditampilkan **sekali** dan bisa disalin; kirim juga lewat tombol "Simpan ke WhatsApp saya" (tautan `wa.me` ke nomor pembeli sendiri).
- **FR-B7** Draft bisa dilanjutkan lewat tautan kelola selama belum aktif.
- AC: pembeli menyelesaikan order dari HP dalam kurang dari 10 menit dengan 6 foto; data tidak hilang saat refresh (draft tersimpan).

### Modul C — Preview & pembayaran manual
- **FR-C1** Preview di `/preview/[kode]?t=token`: konten penuh + watermark diagonal berulang + banner "Preview, belum aktif". `noindex`, tidak menambah penghitung dibuka, tidak bisa dibagikan sebagai gift (token rahasia, kedaluwarsa bersama draft).
- **FR-C2** Halaman pembayaran: instruksi QRIS/transfer (gambar QRIS dan nomor diatur admin), nominal dari pengaturan, tombol konfirmasi via WhatsApp berisi kode order.
- **FR-C3** Upload bukti bayar (gambar), tersimpan di folder Drive yang tidak dibagikan (hanya pemilik/admin).
- **FR-C4** Halaman `/lacak/[kode]` menampilkan **status saja** (tanpa konten), dibatasi laju untuk mencegah penebakan kode.

### Modul D — Panel admin (Google Sheet + menu Apps Script)
- **FR-D1** Admin = pemilik/akun yang diberi akses ke spreadsheet "Temu Waktu Gift DB". Tidak ada web admin di v1. Akun memakai verifikasi 2 langkah.
- **FR-D2** Tab `Orders` menampilkan semua order dengan filter status; tiap baris punya tautan **preview admin** dan tautan **bukti bayar** (Drive).
- **FR-D3** Menu "Temu Waktu": **Setujui** (set `activated_at`, `expires_at = + active_days`, buat `public_id`), **Tolak** (alasan wajib; pembeli dapat memperbaiki), **Perpanjang**, **Tangguhkan/Aktifkan kembali**, **Hapus permanen** (konfirmasi ganda; hapus konten + file Drive), **Buat kode pengujian**.
- **FR-D4** Library musik dikelola di tab `Music` (judul, artis, sumber lisensi, URL lisensi, `file_path`, aktif/nonaktif); file lagu masuk `public/music/` lewat commit dan deploy.
- **FR-D5** Pengaturan di tab `Settings`: harga, masa aktif (hari), masa tenggang, nomor WhatsApp admin, QRIS, teks instruksi bayar.
- **FR-D6** Tab `Reports` menampung laporan penerima; tindakan cepat: tangguhkan gift terkait.
- **FR-D7** Penghitung dibuka (jumlah, pertama dan terakhir dibuka) tampil per gift di tab `Gifts`.
- **FR-D8** Edit order oleh admin memakai form pembeli yang sama lewat tautan `/kelola/<kode>?a=<tanda tangan admin>`.
- **FR-D9** Setiap tindakan menu tercatat di tab `Audit` (waktu, email admin, aksi, kode order).
- AC: dari "bukti bayar masuk" sampai "link aktif" admin cukup membuka satu baris dan memilih satu menu; semua transisi divalidasi `canTransition`.

---

### Modul E — Penyajian gift (penerima)
- **FR-E1** Rute `/g/[slug]` merender gift dari `gift.json` + template + tema. Slug = `custom_slug` atau `public_id` acak.
- **FR-E2** Jika ada password: server memverifikasi, **konten tidak dikirim ke klien sebelum benar**. Percobaan dibatasi.
- **FR-E3** Mobile-first, hormati `prefers-reduced-motion`, audio hanya mulai setelah interaksi pengguna.
- **FR-E4** Penghitung dibuka: dipanggil dari klien setelah scene pertama dimulai; dedupe 30 menit (penyimpanan lokal + cache server); abaikan bot dan preview.
- **FR-E5** Credit "Dibuat dengan Temu Waktu" di akhir; tombol "Laporkan" kecil dan tidak mengganggu.
- **FR-E6** Status `expired`/`suspended`/`deleted` menampilkan halaman informatif, tanpa konten.
- **FR-E7** Preview link di WhatsApp (Open Graph): gambar dan teks **generik** bertema template, **tanpa** foto atau nama dari isi gift.
- AC: gift terbuka dari WhatsApp in-app browser Android dan iOS Safari tanpa error; tidak ada konten pribadi terlihat di sumber halaman sebelum unlock.

### Modul F — Siklus hidup & pembersihan
- **FR-F1** Cron harian: (a) hapus draft/awaiting_payment yang melewati `draft_expires_at` (default 7 hari) beserta aset; (b) tandai `active` → `expired` bila `expires_at` lewat; (c) hapus permanen gift `expired` setelah masa tenggang (default 30 hari) dan kosongkan data pribadi di baris order.
- **FR-F2** Admin dapat memperpanjang gift selama masa tenggang.
- AC: tidak ada file yatim di storage setelah penghapusan (diuji dengan skrip rekonsiliasi).

### Modul G — Hukum & kepercayaan
- **FR-G1** Halaman Syarat Layanan dan Kebijakan Privasi (kerangka di Lampiran A); pembeli **wajib mencentang** persetujuan sebelum kirim form.
- **FR-G2** Tombol Laporkan → catat alasan, tampil di admin.
- **FR-G3** Penghapusan data atas permintaan pembeli dilayani admin (hapus manual) dan dicatat.

---

## 6. Kebutuhan non-fungsional

- **Mobile-first**: sebagian besar traffic dari WhatsApp/HP. Uji di Android mid-range dan iOS Safari.
- **Performa**: kompres foto saat upload; muat pustaka animasi berat (mis. GSAP) hanya pada template yang memerlukannya (lazy load); gambar dilayani dengan ukuran sesuai.
- **Keamanan**: endpoint Apps Script bersifat publik, jadi semua action memvalidasi input, token, dan status di server; token kelola disimpan sebagai hash; rate limit per objek + global (Apps Script tidak melihat IP klien); honeypot dan Turnstile pada aksi pembuatan/laporan; tanpa render HTML dari input pengguna; rahasia hanya di Script Properties.
- **Privasi**: foto dilayani lewat tautan Drive (siapa pun yang tahu ID file dapat membukanya; ID acak dan panjang, dan untuk gift ber-password baru dikirim setelah unlock); bukti bayar di folder tak-dibagikan; OG generik; `noindex`; penghapusan nyata untuk data konten; kebijakan privasi menyebut hal ini secara jujur.
- **Aksesibilitas**: kontras teks memenuhi WCAG AA, teks alternatif foto dari caption, animasi dapat dikurangi.
- **Operasional**: backup dan batas ukuran dipantau; env rahasia hanya di server.

---

## 7. Biaya operasional

**Target: Rp0 untuk infrastruktur** (domain yang sudah ada tidak dihitung).

| Komponen | Layanan | Catatan (diverifikasi dari sumber publik, Juli–September 2026) |
|---|---|---|
| Hosting frontend | Cloudflare Pages (gratis) | Permintaan aset statis gratis dan tanpa batas; Functions (tidak dipakai di v1) dibatasi 100.000 permintaan/hari. Sumber sekunder menyebut paket gratis mengizinkan penggunaan komersial; **baca syarat layanan resmi sebelum rilis** |
| API + database + admin | Apps Script + Google Sheets | Gratis di akun Google biasa; kuota: 30 eksekusi simultan per pengguna, 6 menit per eksekusi, trigger 90 menit/hari, UrlFetch (panggilan keluar) 20.000/hari |
| Foto | Google Drive | Sekitar 15 GB per akun Google gratis (dibagi dengan Gmail/Foto, sepengetahuan saya). 12 foto × ±300 KB ≈ 3–4 MB per gift → kira-kira beberapa ribu gift |
| Anti-bot | Cloudflare Turnstile (opsional) | Periksa syarat dan batas gratisnya |

**Mengapa struktur awal diganti:** rancangan pertama memakai Vercel + Supabase. Vercel Hobby (gratis) hanya untuk penggunaan non-komersial (Pro ± US$20 per pengguna/bulan), dan Supabase Free menjeda proyek yang tidak aktif ±7 hari (Pro ± US$25/bulan). Itu berarti ± US$45/bulan (±Rp740.000 dengan kurs asumsi Rp16.500) hanya agar legal dan stabil, yang titik impasnya 15–30 pesanan/bulan. Struktur sekarang menghindari biaya itu, dengan imbalan batas kuota Apps Script dan privasi foto yang lebih tipis (lihat §9).

**Jalur pindah:** bila kuota/latensi mulai mengganggu, pindah ke Cloudflare D1 + R2 (gratis, SQL asli, foto privat) atau Supabase Pro; lapisan `api` membuat perpindahan tidak menyentuh UI (ARCHITECTURE §12).

> Semua angka dan syarat layanan bisa berubah. Verifikasi di halaman resmi masing-masing penyedia sebelum membuat keputusan.

---

## 8. Metrik keberhasilan (diturunkan dari database, tanpa analytics pihak ketiga di v1)

- Order dibuat → dikirim → dibayar → aktif (funnel dari kolom `status`).
- Waktu rata-rata dari bukti bayar masuk sampai aktif.
- Persentase gift yang dibuka sedikitnya sekali (`view_count > 0`).
- Jumlah laporan per 100 gift aktif.
- Target angka ditetapkan **setelah** ada baseline 1–2 bulan pertama.

---

## 9. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Hak cipta musik | Takedown, risiko hukum | Library berlisensi + embed resmi; tanpa upload MP3; catat sumber lisensi tiap lagu |
| Konten pelecehan / foto tanpa izin | Reputasi dan hukum | Tinjau manual sebelum aktif, ketentuan layanan, tombol laporan, penangguhan cepat |
| Data pribadi (UU PDP) | Kewajiban hukum | Minimalkan data, hapus nyata, bukti bayar di folder tak-dibagikan, kebijakan privasi; **konsultasikan ke ahli hukum** sebelum rilis |
| Upload publik disalahgunakan | Biaya storage, spam | Rate limit, batas file, kompres, pembersihan draft otomatis |
| Admin sebagai bottleneck | Lambat aktivasi | Dua layar saja untuk tindakan; notifikasi otomatis ditunda tapi dicatat sebagai pengembangan berikutnya |
| Aset repo lama berisi data nyata | Kebocoran data pribadi di katalog | Wajib sanitasi (lihat `TEMPLATES.md` §6); repo baru tanpa riwayat git lama |
| Karakter/IP pihak lain di aset | Klaim hak cipta | Ganti dengan aset orisinal atau berlisensi |
| Kuota/latensi Apps Script (30 eksekusi simultan, cold start) | Lambat atau error saat lonjakan | Satu panggilan per pembukaan, layar loading, uji beban sebelum rilis, jalur pindah ke D1/Supabase |
| Foto di Drive dapat dibuka oleh pemegang ID file | Privasi lebih tipis dari bucket privat | ID acak panjang, ID baru dikirim setelah unlock, bukti bayar tak dibagikan, kebijakan privasi jujur, opsi pindah ke R2 |
| Sheet adalah satu-satunya basis data | Salah edit/hapus oleh admin, akun Google terkunci | 2FA, hak akses minimal, ekspor/backup berkala, tab `Audit` |
| Syarat layanan penyedia gratis (Cloudflare, Turnstile) berubah | Terpaksa pindah/bayar | Lapisan `api` terpisah; baca syarat sebelum rilis |
| Positioning brand kabur (Bridal Atelier vs gift murah) | Kebingungan pembeli | Landing dan visual terpisah, hanya brand dan footer yang dibagi |

---

## 10. Fase dan jadwal (perkiraan; bergantung jam kerja per minggu, belum diketahui)

| Fase | Isi | Perkiraan |
|---|---|---|
| 0 | Bootstrap + **spike teknis** (CORS ke Apps Script, ukuran upload, latensi, rewrite Pages, tampilan foto Drive di WhatsApp) | 3–4 hari |
| 1 | Fondasi: skema Sheets, core Apps Script + tes, mesin render, template Birthday Story | 1,5–2 minggu |
| 2 | Alur order: form dinamis, upload foto, kode order, preview ber-watermark, status/lacak | 1,5 minggu |
| 3 | Admin di Sheet (menu), cron harian, penghitung dibuka, laporan | 1 minggu |
| 4 | Template Anniversary dan Greeting Lite, preset tema, library musik + embed | 2 minggu |
| 5 | Rilis: landing + katalog + demo, syarat/privasi, header/OG, uji beban, uji HP | 1–1,5 minggu |

Total ≈ 6–8 minggu. Setiap fase punya checklist penerimaan di `ANTIGRAVITY_PROMPTS.md`.

---

## 11. Hal yang masih terbuka

1. **Harga final** (Rp25.000–50.000) dan harga perpanjangan.
2. **Jam kerja per minggu** yang tersedia, untuk mengunci jadwal.
3. **Sub-nama lini** dan **nama subdomain** final.
4. **Sumber musik bebas royalti** dan syarat lisensinya (periksa apakah redistribusi file diizinkan).
5. **Konsultasi hukum** untuk Syarat Layanan dan Kebijakan Privasi.
6. Konten demo fiktif dan aset visual orisinal untuk tiga template.
7. Hasil **spike Fase 0** dan **uji beban** Apps Script; keputusan tetap atau pindah backend bergantung pada hasilnya.
8. Syarat layanan Cloudflare (penggunaan komersial) dan Turnstile.

---

## Lampiran A — Kerangka Syarat Layanan dan Kebijakan Privasi (draf kerangka, bukan nasihat hukum)

**Syarat Layanan (poin utama):** pembeli menyatakan konten milik sendiri atau berizin; larangan pelecehan, ancaman, konten dewasa, ujaran kebencian, dan foto orang lain tanpa izin; hak admin menolak, menangguhkan, atau menghapus gift; masa aktif 1 tahun dan masa tenggang; tidak ada pengembalian dana setelah aktif kecuali kesalahan layanan (**putuskan sendiri**); batas tanggung jawab; cara melapor.

**Kebijakan Privasi (poin utama):** data yang dikumpulkan (kontak pembeli, konten gift, foto, bukti bayar, jumlah dibuka); tujuan; lama penyimpanan dan penghapusan; siapa yang bisa mengakses (admin); penyedia pihak ketiga (hosting, database); hak pembeli untuk meminta penghapusan; kontak.

> Saya bukan pengacara. Kerangka ini hanya titik awal diskusi dengan ahli hukum.
