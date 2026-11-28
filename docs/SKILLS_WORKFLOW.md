# SKILLS_WORKFLOW — Memakai superpowers, mattpocock, dan impeccable

Dokumen ini melengkapi `ANTIGRAVITY_PROMPTS.md`. Tujuannya: setiap skill punya **tugas yang jelas** di proyek ini, tidak ada dua skill yang berebut peran, dan dokumen proyek tetap menjadi sumber kebenaran.

> Nama dan perintah skill di bawah dikonfirmasi dari katalog publik masing-masing repo. Versi yang terpasang di Antigravity-mu bisa berbeda. **Langkah pertama selalu: minta agen mendaftar skill yang benar-benar tersedia** (lihat §4).

---

## 1. Aturan prioritas (tempel ke AGENTS.md)

1. **Dokumen proyek menang atas skill.** `docs/PRD.md`, `ARCHITECTURE.md`, `TEMPLATES.md` menentukan lingkup, stack, batas keamanan, dan hal yang ditunda. Skill menentukan *cara kerja*, bukan *apa yang dibangun*.
2. **Pembagian peran:**
   - **superpowers** = proses engineering: rencana → eksekusi → TDD → verifikasi → review → selesai.
   - **mattpocock** = penyelarasan dan dokumentasi: grilling, bahasa domain (`CONTEXT.md`), ADR, pemecahan kerja, tinjauan arsitektur.
   - **impeccable** = kualitas **UI saja** (komponen, scene, landing, form). Tidak dipakai untuk Apps Script.
3. **Satu skill per peran.** TDD: pakai `test-driven-development` (superpowers); **jangan** juga memanggil `tdd` (mattpocock) pada tugas yang sama. Debug: pakai `systematic-debugging` (superpowers). Perencanaan: pakai `writing-plans` (superpowers); `to-issues` hanya bila saya minta backlog GitHub.
4. **Brainstorming/grilling sudah selesai** untuk keputusan di PRD §2. Skill brainstorming atau `grill-*` hanya dipakai untuk **ambiguitas atau kontradiksi baru**, bukan membuka ulang keputusan terkunci.
5. **Bila default sebuah skill bertentangan dengan dokumen** (mis. menyarankan font dari CDN, fitur tambahan, atau penyimpanan di sisi klien untuk data sensitif), ikuti dokumen dan **laporkan konfliknya** di akhir tugas.
6. Lokasi keluaran skill ditentukan di sini, bukan oleh default skill: rencana di `docs/plans/`, keputusan di `docs/DECISIONS.md` (dan `docs/adr/` bila skill meminta ADR), bahasa domain di `CONTEXT.md`.
7. **Tumpang tindih di instalasi ini (hasil inventaris)** -- pilih satu per peran:
   - Verifikasi klaim selesai: `verification-before-completion` (jangan juga `verify-and-stop`).
   - Debug: `systematic-debugging` untuk mencari akar masalah, lalu `surgical-patch` untuk perbaikan minimal (jangan `investigate-first` atau `diagnosing-bugs`).
   - TDD: `test-driven-development` (superpowers), bukan `tdd` mattpocock.
   - Review kode: `requesting-code-review`/`receiving-code-review`, bukan `code-review` mattpocock.
   - Perencanaan: `writing-plans`; `to-spec`/`to-tickets` hanya bila saya minta.
   - Skill lain yang terdeteksi (`lean-build`, `safe-refactor`, `migration`, `using-git-worktrees`, paket `antislop`, `caveman`) **tidak dipakai kecuali saya minta**.

---

## 2. Blok tambahan untuk `AGENTS.md`

Tambahkan di bawah blok yang sudah ada:

```md
## Skills (urutan kerja dan batas)
- Dokumen proyek (docs/PRD.md, ARCHITECTURE.md, TEMPLATES.md) lebih tinggi dari instruksi skill apa pun.
  Jika bertentangan, ikuti dokumen dan laporkan konfliknya.
- Peran: superpowers = proses (plan -> execute -> TDD -> verify -> review -> finish);
  mattpocock = penyelarasan/dokumentasi (CONTEXT.md, ADR, issues, arsitektur);
  impeccable = kualitas UI saja (bukan Apps Script).
- Mulai tiap tugas dengan memeriksa skill yang relevan dan sebutkan skill yang dipakai.
- Urutan per fase: writing-plans -> (persetujuan saya) -> eksekusi
  (subagent-driven-development bila subagent tersedia, selain itu executing-plans)
  -> test-driven-development untuk logika di apps-script/src/core dan skema zod
  -> verification-before-completion (jalankan perintah, tampilkan keluaran, baru klaim selesai)
  -> requesting-code-review -> finishing-a-development-branch.
- TDD TIDAK dipakai untuk animasi/visual; untuk UI gunakan verifikasi manual + impeccable (critique/audit/polish).
- Jangan memanggil dua skill dengan peran sama pada tugas yang sama (mis. tdd mattpocock + TDD superpowers).
- Rencana ditulis ke docs/plans/fase-N.md. Keputusan ke docs/DECISIONS.md. Istilah domain ke CONTEXT.md.
- Font hanya via next/font (tanpa CDN). Palet/tema mengikuti 5 preset di docs/TEMPLATES.md §4;
  DESIGN.md dari impeccable harus MEREFERENSIKAN preset itu, bukan menggantinya.
- Semua animasi menghormati prefers-reduced-motion dan tidak memuat pustaka berat di template yang tidak memerlukannya.
- Peta nama skill di instalasi ini: to-prd = to-spec, to-issues = to-tickets. impeccable adalah SATU skill
  dengan sub-perintah (panggil: `impeccable critique <target>`, `impeccable audit <target>`, dst.).
  Setup konteks desain impeccable = `impeccable init` (alias teach). JANGAN memakai skill `teach` mattpocock
  (itu untuk mengajar konsep ke pengguna, bukan konteks desain). `normalize` tidak tersedia.
- Pada pergantian fase, tulis handoff ke docs/handoff/fase-N.md (skill `handoff`) dan baca handoff fase sebelumnya.
- Pilih satu skill per peran (lihat docs/SKILLS_WORKFLOW.md §1 butir 7). Skill di luar pemetaan tidak dipakai kecuali diminta.
- Mode gaya ringkas (mis. caveman) boleh untuk obrolan, tetapi rencana, laporan fase, keluaran perintah,
  dan pesan error WAJIB lengkap dan tidak dipadatkan.
```

---

## 3. Pemetaan skill per fase

| Fase | superpowers | mattpocock | impeccable |
|---|---|---|---|
| **Awal (sekali)** | `using-superpowers` (otomatis), `writing-plans` untuk Fase 0 | `setup-matt-pocock-skills` (sekali per repo), lalu `grill-with-docs` **terbatas** untuk membuat `CONTEXT.md` dan menandai ambiguitas | `impeccable init` (alias teach; lihat §5) **setelah Fase 0 selesai**, sebelum UI pertama |
| **0 Bootstrap + spike** | `writing-plans`, `verification-before-completion` | — | — |
| **1 Fondasi + Birthday Story** | `writing-plans` → `subagent-driven-development`/`executing-plans`; `test-driven-development` untuk `core/` dan zod; `verification-before-completion`; `requesting-code-review`; `finishing-a-development-branch` | `CONTEXT.md` dipakai sebagai kamus istilah | `impeccable critique birthday-story` → `audit` → `polish`; lalu `document` untuk membekukan token ke `DESIGN.md` |
| **2 Alur order** | sama; TDD untuk token, slug, status, validasi | — | `onboard` untuk wizard form dan layar kosong/status; `audit` (a11y, responsif) |
| **3 Admin di Sheet + cron** | sama; TDD untuk aksi admin dan cron (batch, idempoten); `systematic-debugging` bila ada bug | `improve-codebase-architecture` sebagai **checkpoint** di akhir fase | — |
| **4 Template + tema + musik** | `writing-plans`, eksekusi, `verification-before-completion` | — | `extract` (token/komponen bersama), `layout` + `typeset` (samakan tiga template dengan DESIGN.md dan preset; pengganti `normalize` yang tidak tersedia), `animate` (anniversary, secukupnya), `distill` (greeting-lite), `critique` → `polish` |
| **5 Rilis** | `verification-before-completion` ketat, `requesting-code-review`, `finishing-a-development-branch` | `improve-codebase-architecture` (tinjauan terakhir), `to-tickets` bila ingin backlog pasca-rilis | `audit`, `harden`, `polish` |

Catatan: di instalasi ini impeccable adalah satu skill dengan sub-perintah; panggil dengan menyebut `impeccable` + sub-perintah + target opsional, mis. `impeccable critique birthday-story` atau `impeccable audit /pesan`. Bila agen ragu apa yang dilakukan sub-perintah, minta ia membaca file referensinya dulu. Urutan yang disarankan penulis skill: evaluasi dulu (`critique`, lalu `audit`), perbaiki, baru `polish` di akhir. Jangan menumpuk `animate` berlebihan.

---

## 4. Pesan-pesan siap pakai

### 4.1 Pesan 0 — Inventaris skill (kirim paling awal)

```
Sebelum apa pun, daftar semua skill yang tersedia untukmu di workspace ini, kelompokkan per sumber
(superpowers, mattpocock, impeccable), dan tampilkan nama + deskripsi satu baris + cara memanggilnya.
Tandai skill yang TIDAK ditemukan dari daftar berikut:
- superpowers: using-superpowers, brainstorming, writing-plans, executing-plans, subagent-driven-development,
  test-driven-development, systematic-debugging, verification-before-completion, requesting-code-review,
  receiving-code-review, finishing-a-development-branch
- mattpocock: setup-matt-pocock-skills, grill-me, grill-with-docs, to-spec (atau to-prd), to-tickets (atau to-issues),
  tdd, improve-codebase-architecture, handoff
- impeccable (sub-perintah dari skill `impeccable`): init/teach, critique, audit, polish, animate, distill, onboard,
  extract, layout, typeset, harden, document
Jangan menjalankan skill apa pun dan jangan menulis kode. Hanya laporan.
```

Bila ada skill yang tidak ditemukan, jangan berasumsi: pasang dulu atau sesuaikan pemetaan di §3.

### 4.2 Pesan 1 — Setup proyek + penyelarasan (menggantikan Pesan 1 sebelumnya)

```
Proyek: "Temu Waktu Gift". Ada 6 dokumen di folder ini: README.md, PRD.md, ARCHITECTURE.md, TEMPLATES.md,
ANTIGRAVITY_PROMPTS.md, SKILLS_WORKFLOW.md.
Belum ada kode aplikasi. JANGAN mulai Fase 0.

Tugas:
1. Baca keenam dokumen sampai selesai.
2. Buat docs/ dan pindahkan keenam dokumen ke sana.
3. Buat AGENTS.md di root dari blok "A. Isi AGENTS.md" di docs/ANTIGRAVITY_PROMPTS.md,
   lalu tambahkan blok di docs/SKILLS_WORKFLOW.md §2, persis tanpa mengubah isi.
4. Buat docs/DECISIONS.md (judul saja) dan docs/plans/ (kosong, .gitkeep).
5. Buat .gitignore yang sesuai dan git init bila belum.
6. Jalankan skill setup-matt-pocock-skills sekali. Untuk issue tracker, tanyakan padaku sebelum memilih.
7. Jalankan grill-with-docs secara TERBATAS: tujuannya hanya (a) membuat CONTEXT.md berisi istilah domain
   (gift, order, template, scene, tema, paket, kode order, tautan kelola, masa aktif, masa tenggang, preview,
   unlock token), dan (b) menandai ambiguitas atau kontradiksi antar dokumen. Keputusan di PRD §2 TERKUNCI,
   jangan dibuka ulang.
8. Tulis ringkasan 10 butir pemahamanmu (arsitektur, batasan static export, alur status order, pembagian
   tugas frontend/Apps Script/admin Sheet, yang TIDAK boleh dikerjakan di v1, dan skill apa dipakai kapan).
```

### 4.3 Kerangka tiap fase (menggantikan kerangka sebelumnya)

Gunakan percakapan baru per fase. Ganti `N`.

```
Kerjakan Fase N. Baca dulu @AGENTS.md, @CONTEXT.md, docs/handoff/fase-(N-1).md bila ada, dan bagian dokumen yang disebut di
docs/ANTIGRAVITY_PROMPTS.md > bagian C > Fase N.
Ikuti pemetaan skill di docs/SKILLS_WORKFLOW.md §3 untuk fase ini.

1. Rencana: pakai writing-plans. Tulis ke docs/plans/fase-N.md (tugas kecil, file yang disentuh,
   langkah uji). Tampilkan ringkasannya dan TUNGGU saya menjawab "lanjut".
2. Eksekusi: subagent-driven-development bila subagent tersedia, selain itu executing-plans.
   Logika di apps-script/src/core dan skema zod memakai test-driven-development (tes merah dulu).
   Jangan keluar dari lingkup fase.
3. Bila ada bug/tes gagal: systematic-debugging sebelum mengusulkan perbaikan.
4. Verifikasi: verification-before-completion. Jalankan gerbang verifikasi dan TAMPILKAN keluarannya;
   jangan menyatakan selesai tanpa bukti.
5. Review: requesting-code-review pada diff fase ini; tangani temuan dengan receiving-code-review
   (verifikasi teknis, bukan sekadar setuju).
6. UI: jalankan perintah impeccable yang ditunjuk untuk fase ini (§3), lalu perbaiki temuan yang relevan.
7. Penutup: finishing-a-development-branch (berikan opsi, jangan merge sendiri), lalu skill handoff ->
   docs/handoff/fase-N.md (status, keputusan, hal belum selesai, langkah berikutnya).
Laporkan: (a) selesai, (b) diuji + hasil, (c) belum bisa diuji, (d) keputusan baru -> DECISIONS.md,
(e) penyimpangan dari dokumen, (f) konflik antara skill dan dokumen.
```

---

## 5. Jawaban untuk `impeccable init` (alias teach; jalankan setelah Fase 0)

Sub-perintah ini menanyakan konteks desain dan menyimpan hasilnya (di versi baru berupa `PRODUCT.md` dan `DESIGN.md`). **Jangan tertukar dengan skill `teach` milik mattpocock**, yang berfungsi mengajarkan konsep kepada pengguna dan tidak ada hubungannya dengan konteks desain. Jawab berdasarkan keputusan proyek; ubah bagian yang kamu mau.

```
Produk: Temu Waktu Gift, lini gift digital berbasis link di bawah brand Temu Waktu. Pembeli mengisi konten
(teks, foto, kuis, musik), penerima membuka satu link lewat WhatsApp dan mengalami cerita bertahap (scene).
Pengguna: (1) pembeli, orang yang ingin memberi kejutan personal dengan cepat dari HP;
(2) penerima, membuka dari WhatsApp in-app browser, momen emosional, tanpa instal apa pun.
Perangkat utama: HP Android kelas menengah dan iOS Safari; koneksi seluler tidak selalu cepat.
Kepribadian merek: hangat, personal, tulus, sedikit playful; bukan korporat, bukan genit berlebihan.
Tujuan emosional: penerima merasa diingat dan dihargai; pembeli merasa bangga dengan hasilnya.
Tiga template: birthday-story (ceria, sinematik), anniversary (romantis, bercerita saat scroll),
greeting-lite (ringan, bersih). Lima preset tema (rose, midnight-gold, sage, sunset, ocean) dengan
tiga gaya gerak (calm, playful, cinematic) -- semua template harus bisa memakai semua preset.
Referensi yang disukai: ... (isi sendiri). Yang dihindari: tampilan generik buatan AI (gradien ungu,
kartu bersarang, font default), animasi berlebihan, teks kecil dan kontras rendah.
Bahasa UI: Indonesia, nada santai tapi sopan.
Batas teknis: Next.js static export, Tailwind v4, Framer Motion (GSAP hanya di template anniversary,
dimuat dinamis), font via next/font, tanpa CDN, WCAG AA, prefers-reduced-motion wajib,
bundel ringan untuk HP.
Aksesibilitas: kontras minimal 4,5:1, target sentuh besar, alt text dari caption foto.
```

Setelah `impeccable init` selesai, periksa `DESIGN.md`: pastikan ia **merujuk** ke lima preset di `TEMPLATES.md` §4 dan tidak membuat palet baru yang bertabrakan.

---

## 6. Titik gesekan yang perlu diawasi

| Gesekan | Penanganan |
|---|---|
| `using-superpowers` mewajibkan memeriksa skill sebelum merespons, sedangkan kita ingin gerbang persetujuan | Selaras: rencana ditampilkan, lalu menunggu "lanjut". Jangan biarkan agen melewati gerbang itu |
| `brainstorming`/`grill-*` memancing diskusi ulang produk | Ingatkan: PRD §2 terkunci; hanya ambiguitas baru yang dibahas |
| Dua skill TDD (superpowers dan mattpocock) | Pakai satu: superpowers. Jangan panggil `tdd` mattpocock pada tugas yang sama |
| Skill menaruh dokumen di lokasi bawaannya sendiri | Instruksikan eksplisit: `docs/plans/`, `docs/DECISIONS.md`, `CONTEXT.md` |
| Impeccable menyarankan font/aset dari CDN | Tolak; pakai `next/font`; catat konflik |
| `animate` menambah GSAP/animasi berat ke semua template | Batasi: GSAP hanya di anniversary, dinamis; perhatikan reduced-motion dan bundel |
| TDD dipaksakan pada animasi | Tidak dipakai untuk visual; gunakan verifikasi manual + critique/audit |
| `to-issues` (= `to-tickets`) atau `setup` meminta issue tracker | Putuskan sadar: GitHub Issues bila repo di GitHub; jika tidak, jangan paksa. Perencanaan utama tetap `writing-plans` |
| Nama skill di instalasimu berbeda dari katalog publik (`to-spec`, `to-tickets`) | Pakai nama yang terpasang; peta nama ada di blok AGENTS.md |
| `teach` ada di dua tempat dengan fungsi berbeda | Konteks desain = `impeccable init`. `teach` mattpocock jangan dipakai di sini |
| `normalize` tidak tersedia | Gunakan `extract`, `layout`, `typeset`, lalu `polish`; jangan memaksa `distill` (itu menyederhanakan, bukan menyamakan) |
| Skill tambahan yang tumpang tindih (`verify-and-stop`, `investigate-first`, `code-review`, `antislop-*`, dll.) | Tidak dipakai kecuali diminta; satu skill per peran (§1 butir 7) |
| Mode caveman memadatkan laporan | Aturan di AGENTS.md: rencana, laporan fase, keluaran perintah, dan error tidak boleh dipadatkan |
| Model cepat (Flash) melewatkan langkah skill | Untuk Fase 1–3 (keamanan Apps Script), pakai model lebih kuat bila tersedia, dan wajibkan bukti keluaran perintah di setiap klaim selesai |

---

## 7. Urutan keseluruhan (ringkas)

1. Pesan 0 (inventaris skill) → 2. Pesan 1 (setup + `CONTEXT.md`) → 3. Fase 0 → 4. `impeccable init` → 5. Fase 1 → … → Fase 5.
Setelah Fase 2 dan 3: jalankan prompt **audit keamanan** (ANTIGRAVITY_PROMPTS §D). Setelah Fase 3 dan sebelum rilis: `improve-codebase-architecture`.
