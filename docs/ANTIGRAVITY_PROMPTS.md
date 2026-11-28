# ANTIGRAVITY_PROMPTS — Panduan Build per Fase (struktur biaya nol)

> **Memakai skill superpowers, mattpocock, dan impeccable?** Baca `SKILLS_WORKFLOW.md` lebih dulu. Pesan pembuka dan kerangka per fase di sana **menggantikan** "Pesan 1/2" lama di percakapan, sedangkan prompt isi tiap fase di bawah tetap berlaku.

Cara pakai:
1. Buat repo baru `temu-waktu-gift` (tanpa riwayat repo lama). Salin folder `docs/` (README, PRD, ARCHITECTURE, TEMPLATES, file ini).
2. Taruh blok **AGENTS.md** di root repo.
3. Jalankan **satu fase per sesi**. Tempel prompt fase, tunggu selesai, jalankan **gerbang verifikasi**, tinjau diff sendiri, commit, baru lanjut.
4. Jangan minta agen mengerjakan dua fase sekaligus.

---

## A. Isi `AGENTS.md`

```md
# Aturan untuk agen — Temu Waktu Gift

Baca lebih dulu: docs/PRD.md, docs/ARCHITECTURE.md, docs/TEMPLATES.md.

## Wajib
- Next.js versi ini bisa berbeda dari pengetahuanmu. Sebelum memakai API/konvensi Next.js,
  baca dokumen yang sesuai di node_modules/next/dist/docs/.
- Frontend memakai `output: 'export'`: TIDAK ada Route Handler, Server Action, middleware, next/image optimizer,
  OG dinamis. Semua data lewat lib/api (antarmuka GiftApi) -> Apps Script.
- Kerjakan HANYA fase yang diminta. Jangan menambah fitur dari fase lain atau dari daftar "ditunda" di PRD.
- Semua teks UI dalam Bahasa Indonesia.
- Endpoint Apps Script bersifat PUBLIK: validasi semua input, token, dan status di server (Apps Script).
  Jangan menaruh rahasia di frontend. Jangan percaya data dari klien.
- Logika Apps Script yang bisa dipisah ditulis sebagai fungsi MURNI di apps-script/src/core dan diuji Vitest.
- Semua penulisan ke Sheets dibungkus LockService; baca/tulis dalam batch.
- Tidak ada dangerouslySetInnerHTML. Tidak ada script/CSS/font dari CDN; pustaka dari npm; font lewat next/font.
- Tidak ada data pribadi nyata di repo (nama, foto, surat, lagu). Konten demo harus fiktif.
- Jangan commit rahasia. Perbarui .env.example dan dokumentasi Script Properties saja.
- Hormati prefers-reduced-motion; audio hanya setelah interaksi pengguna.

## Gerbang sebelum menyatakan selesai
Frontend: npm run lint && npx tsc --noEmit && npm run build
Apps Script: npm run test (Vitest) && clasp push berhasil (jika diminta)
Jelaskan apa yang diuji manual dan apa yang belum bisa diuji.

## Gaya kerja
- Perubahan kecil dan terarah. Jika dokumen ambigu atau bertentangan, berhenti dan tanyakan.
- Catat keputusan teknis dan hasil spike/uji di docs/DECISIONS.md.

(Bila memakai skill: tambahkan blok "Skills" dari docs/SKILLS_WORKFLOW.md §2 di bawah ini.)
```

---

## B. Persiapan manual (dikerjakan pemilik, bukan agen)

- [ ] Akun Google khusus proyek (aktifkan verifikasi 2 langkah). Buat spreadsheet "Temu Waktu Gift DB" dan folder Drive root; **jangan** bagikan ke akun lain kecuali admin.
- [ ] Akun Cloudflare (Pages). **Baca syarat layanan** terkait penggunaan komersial paket gratis. Siapkan subdomain (CNAME ke Pages).
- [ ] (Disarankan) Buat situs Cloudflare Turnstile; baca syarat/batas gratisnya.
- [ ] Siapkan gambar QRIS, nomor WhatsApp admin, teks instruksi bayar.
- [ ] Kumpulkan 10–20 lagu bebas royalti; **baca syarat lisensi** (khususnya redistribusi file). Catat di `docs/ASSETS.md`.
- [ ] Putuskan harga final dan harga perpanjangan.
- [ ] Jadwalkan konsultasi hukum untuk Syarat Layanan dan Kebijakan Privasi.
- [ ] Periksa visibilitas dua repo lama (TEMPLATES.md §6 butir 6).

---

## C. Prompt per fase

### Fase 0 — Bootstrap + spike teknis (±3–4 hari)

```
Konteks: baca AGENTS.md dan docs/*.md (terutama ARCHITECTURE.md §1–3, §6).
Tugas Fase 0 SAJA:
1. Inisialisasi frontend: Next.js (App Router, TypeScript, Tailwind v4, ESLint), next.config.ts dengan
   output:'export' dan images.unoptimized:true. Pasang zod, framer-motion, canvas-confetti, lucide-react,
   browser-image-compression.
2. Inisialisasi apps-script/ dengan clasp + TypeScript + Vitest. appsscript.json mengaktifkan Advanced Service Drive,
   web app execute-as owner, akses Anyone. Struktur src/ sesuai ARCHITECTURE.md §8.
3. Buat lib/api/{types.ts,index.ts,gas.ts}: antarmuka GiftApi + klien fetch ke NEXT_PUBLIC_API_URL
   (POST, Content-Type text/plain;charset=utf-8, body string JSON, amplop {ok,data|error}).
4. Buat skrip setupDatabase() di Apps Script yang membuat semua tab + header sesuai ARCHITECTURE.md §4 dan
   mengisi Templates + Settings default.
5. SPIKE (tuliskan hasil di docs/DECISIONS.md): (a) fetch dari domain Cloudflare Pages preview ke /exec -- CORS
   berhasil? (b) uploadPhoto dengan base64 ~500 KB x 12 berurutan -- batas ukuran body dan waktu? (c) latensi
   dingin vs hangat getGift; (d) _redirects rewrite /g/* -> /g/index.html berfungsi dan trailingSlash;
   (e) thumbnail?id= untuk file Drive "siapa pun dengan link" tampil di WhatsApp in-app browser.
6. public/_redirects dan public/_headers awal; .env.example; skrip npm typecheck.
Jangan membuat fitur selain halaman placeholder dan endpoint ping/spike.
```

**Penerimaan:** build bersih · Sheet + tab terbuat otomatis · seluruh hasil spike tercatat (jika ada yang gagal, **berhenti dan rundingkan arsitektur** sebelum Fase 1).

---

### Fase 1 — Fondasi + template Birthday Story (±1,5–2 minggu)

```
Konteks: baca ARCHITECTURE.md §4, §6, §9, §10 dan TEMPLATES.md §1, §4, §5.
Tugas Fase 1 SAJA:
1. apps-script core/ (fungsi murni + tes Vitest): validasi gift.json untuk birthday-story, canTransition,
   pembuat order_code/public_id, token HMAC (manage/unlock), hash password HMAC+salt, validasi embed URL.
2. Action Apps Script: ping, getPublicConfig, getGift, unlock, view (+ router di Code.ts, amplop respons, kode error,
   LockService, rate limit CacheService per objek).
3. Frontend: TemplateDefinition, registry, SceneRunner (urutan tetap, onNext, AnimatePresence, scene opsional),
   ThemeProvider + lib/themes.ts (5 preset, kontras WCAG AA), MusicPlayer (library dari public/music dan embed
   tervalidasi; mulai setelah interaksi).
4. Template birthday-story: contentSchema (zod), scene unlock/intro/quiz/letter/finale membaca data, demoContent FIKTIF.
   Gunakan pola komponen repo lama sebagai inspirasi; tulis ulang bersih; jangan menyalin aset.
5. Halaman klien /g (membaca slug dari pathname) dan /demo/[templateId]; status expired/suspended/tidak ditemukan
   menampilkan halaman informatif; noindex.
6. Gift ber-password: konten dan ID foto TIDAK dikirim sebelum unlock valid (uji eksplisit).
Jangan membuat form order, template lain, atau fitur admin.
```

**Penerimaan:** demo birthday-story penuh di HP · `getGift` gift terkunci tidak memuat konten/ID foto · tes Vitest hijau · tidak ada teks personal di kode (grep bersih).

---

### Fase 2 — Alur order (±1,5 minggu)

```
Konteks: baca PRD.md Modul B, C dan ARCHITECTURE.md §4–§7.
Tugas Fase 2 SAJA:
1. Action Apps Script: createOrder (honeypot + Turnstile opsional + batas global), getOrder, saveOrder, submitOrder
   (validasi lengkap + persetujuan syarat), uploadPhoto (token, kuota 12, batas ukuran, whitelist mime, cek magic bytes,
   simpan ke folder order, bagikan "siapa pun dengan link"), deletePhoto, uploadPaymentProof (folder tak-dibagikan
   -> in_review), track, getPreview (token pembeli). Semua transisi lewat canTransition. Tes Vitest untuk core.
2. Frontend: DynamicForm dari formSteps (satu komponen, nanti dipakai juga mode admin), PhotoUploader (kompres klien,
   maks 12, unggah berurutan dengan progres dan retry), ThemePicker, MusicPicker, kolom password + hint, custom slug
   (cek ketersediaan lewat API), persetujuan syarat.
3. Halaman /pesan/[templateId], /pesan/sukses (tampilkan kode + tautan kelola SEKALI dan tombol salin),
   /kelola (lanjut edit, bayar, unggah bukti), /preview (Watermark + banner + noindex), /lacak (status saja).
4. Draft tersimpan otomatis; draft_expires_at dari Settings.draft_days.
Uji: core (status, slug, token), alur draft -> in_review di lingkungan Sheet uji.
Jangan membuat menu admin atau template lain.
```

**Penerimaan:** pembeli menyelesaikan order dari HP dengan 6 foto · refresh tidak menghilangkan draft · `/lacak` tidak membocorkan konten · payment-proof tidak bisa dibuka tanpa akses pemilik Drive.

---

### Fase 3 — Admin di Sheet, cron, penghitung (±1 minggu)

```
Konteks: baca PRD.md Modul D, F dan ARCHITECTURE.md §5, §7, §10.
Tugas Fase 3 SAJA (di Apps Script, tanpa web admin):
1. onOpen: menu "Temu Waktu" dengan aksi: Setujui, Tolak (prompt alasan), Perpanjang (prompt hari),
   Tangguhkan/Aktifkan kembali, Hapus permanen (konfirmasi ganda), Buat kode pengujian.
   Semua lewat canTransition + tulis tab Audit (email admin dari Session.getActiveUser).
2. Kolom admin_preview_link (tanda tangan admin) dan tautan bukti bayar; frontend /preview dan /kelola menerima
   tanda tangan admin (?a=) dan menampilkan mode admin.
3. Hapus permanen memakai Drive Advanced Service (Drive.Files.remove); kosongkan data pribadi di baris order.
4. cron.ts + satu time-driven trigger harian dengan 3 langkah FR-F1; proses per batch di bawah 6 menit;
   ringkasan hasil ke Audit; idempoten.
5. Tab Settings dibaca oleh getPublicConfig (harga, WA, QRIS, instruksi); tab Music dibaca oleh form (library).
6. Action report + tab Reports; penghitung dibuka tampil di Sheet.
Uji: transisi, cron idempoten (jalankan dua kali), batch besar, tidak ada file Drive yatim (skrip rekonsiliasi).
Jangan menambah notifikasi otomatis atau analytics pihak ketiga.
```

**Penerimaan:** dari baris order di Sheet → Setujui → link aktif dan bisa dibuka · hapus permanen benar-benar menghapus file · aksi menu tercatat di Audit · cron dua kali berturut-turut aman.

---

### Fase 4 — Template Anniversary, Greeting Lite, tema, musik (±2 minggu)

```
Konteks: baca docs/TEMPLATES.md §2–§6.
Tugas Fase 4 SAJA:
1. Template anniversary: contentSchema + scene loading/hook/hero/timeline/gallery/letter/interactive/preClosing/closing.
   Port dari konsep repo lama; GSAP dari npm dimuat dinamis hanya di template ini (atau Framer Motion +
   IntersectionObserver). Tidak ada CDN. Tombol 'tidak' yang menghindar harus bisa dipakai di layar sentuh.
2. Template greeting-lite: contentSchema + scene cover/message/photos/closing + preset occasion
   (efek mengikuti occasion; tidak ada konfeti untuk 'maaf').
3. Validasi gift.json kedua template di Apps Script (core/) + tes; lengkapi formSteps (form otomatis mengikuti).
4. Selesaikan seluruh preset tema untuk 3 template; MotionStyle calm/playful/cinematic.
5. Library musik: baca tab Music + file di public/music; MusicPicker dengan judul/mood/pratinjau.
6. demoContent FIKTIF + aset visual orisinal/berlisensi (catat di docs/ASSETS.md).
Uji: render tiap template dengan demoContent; bundel template lain tidak memuat GSAP.
Jangan menyentuh alur order atau menu admin kecuali yang diperlukan untuk template baru.
```

**Penerimaan:** tiga template berjalan di HP dengan lima preset · bundel birthday-story tidak memuat GSAP · tidak ada aset karakter pihak lain · form order tiap template muncul otomatis.

---

### Fase 5 — Rilis (±1–1,5 minggu)

```
Konteks: baca PRD.md Modul A, E, G dan §6.
Tugas Fase 5 SAJA:
1. Landing (hero, cara kerja, katalog 3 template + tombol demo, harga dari getPublicConfig, FAQ, footer),
   navigasi mobile dengan menu hamburger. Halaman marketing indexable; g/preview/kelola/lacak noindex.
2. /syarat dan /privasi dari kerangka PRD Lampiran A (tandai "draf" sampai ditinjau ahli hukum;
   sebutkan bahwa foto dilayani lewat tautan Drive).
3. Gambar OG statis generik + metadata marketing.
4. Tombol Laporkan di gift (action report).
5. Halaman kedaluwarsa/ditangguhkan/tidak ditemukan; 404 ramah; _headers final (CSP, noindex).
6. Pemeriksaan akhir: aksesibilitas dasar, reduced-motion, ukuran bundel, UJI BEBAN Apps Script
   (30-50 pembukaan bersamaan) dan catat hasil di docs/DECISIONS.md, uji manual di Android Chrome,
   WhatsApp in-app browser, iOS Safari.
Jangan menambah fitur baru.
```

**Penerimaan (go/no-go rilis):**
- [ ] Lint, typecheck, build, Vitest bersih.
- [ ] Alur penuh dicoba dengan order uji sungguhan (bayar, setujui, buka link, hapus).
- [ ] Tidak ada data pribadi nyata di repo, katalog, atau riwayat git.
- [ ] Syarat dan Privasi telah ditinjau (atau rilis ditunda).
- [ ] Hasil uji beban dan kuota Apps Script dicatat dan dapat diterima.
- [ ] Syarat layanan Cloudflare (penggunaan komersial) sudah dibaca.
- [ ] Akun Google proyek memakai verifikasi 2 langkah; hak akses Sheet/Drive dicek.
- [ ] Prosedur ekspor/backup Sheet dan hapus data dipahami pemilik.
- [ ] Nomor WA admin, QRIS, harga final terisi di tab Settings.

---

## D. Prompt perbaikan yang sering berguna

**Audit keamanan (setelah Fase 2 dan Fase 3):**
```
Audit read-only (jangan ubah kode). Periksa semua action Apps Script: input tanpa validasi, token yang dibandingkan
tidak waktu-konstan, status/transisi yang bisa dilompati, gift terkunci yang membocorkan konten/ID foto,
payment-proof yang dibagikan, penulisan Sheets tanpa LockService, rate limit yang bisa dilewati,
rahasia di bundel frontend. Laporkan temuan berprioritas beserta berkas dan baris. Jangan perbaiki dulu.
```

**Verifikasi sanitasi (sebelum rilis):**
```
Telusuri seluruh repo termasuk docs/, public/, dan riwayat git terakhir untuk: nama atau panggilan orang sungguhan,
foto/lagu pribadi, aset karakter pihak lain, URL ke repo lama, rahasia yang tercommit. Laporkan hasilnya.
```
