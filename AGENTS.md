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

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo (`CONTEXT.md` at the repo root, ADRs in `docs/adr/`, technical decisions in `docs/DECISIONS.md`). See `docs/agents/domain.md`.
