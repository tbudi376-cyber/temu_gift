# TEMPLATES — Spesifikasi 3 Template Awal

Dokumen ini menerjemahkan dua repo pribadi (`birthday-gift`, `anniversary-surprise`) menjadi template berbasis data, ditambah satu template ucapan umum. Skema umum (`recipient`, `sender`, `music`, `photos`, `theme`) ada di `ARCHITECTURE.md` §5; di sini hanya bagian `scenes` per template.

Prinsip bersama:
- Urutan scene **tetap** per template. Beberapa scene bisa **dimatikan** pembeli (`enabled: false`).
- Semua teks = teks biasa. Batas panjang ditegakkan zod di server.
- Setiap scene menerima `{ content, theme, onNext }`; tidak ada teks atau nama bawaan yang personal di kode.
- Hormati `prefers-reduced-motion`. Audio hanya mulai setelah ketukan pertama pengguna.
- Pustaka animasi dimuat dinamis per template (jangan masukkan GSAP ke bundel template yang tidak memakainya).
- Frontend adalah **static export**: scene dirender di klien dari data yang diambil lewat `lib/api` (tidak ada SSR). Layar loading/pembuka sebaiknya menutupi jeda panggilan API pertama.

---

## 1. Template `birthday-story`  (dari repo `birthday-gift`)

**Sumber:** Next.js 16 + Tailwind v4 + Framer Motion + canvas-confetti. Komponen asli: `UnlockScreen`, `IntroCinematic`, `MiniGame`, `LoveLetter`, `GrandFinale`, dengan orkestrator `currentStep` + `AnimatePresence`. Pola ini langsung dipakai sebagai dasar `SceneRunner`.

| # | Scene | Komponen asal | Opsional? | Perubahan untuk platform |
|---|---|---|---|---|
| 0 | `unlock` | UnlockScreen | muncul hanya bila password diatur | Verifikasi **lewat API Apps Script** (action `unlock`); hint dari `password_hint`; hapus konstanta `SECRET_PASSWORD` |
| 1 | `intro` | IntroCinematic | tidak | Baris sapaan berasal dari data |
| 2 | `quiz` | MiniGame | **ya** | Pertanyaan dari data; jawaban benar tidak boleh bisa dibaca dari sumber halaman bila memungkinkan (lihat catatan) |
| 3 | `letter` | LoveLetter | **ya** | Paragraf dari data; paragraf pertama = sapaan, terakhir = tanda tangan |
| 4 | `finale` | GrandFinale | tidak | Foto polaroid dari `photos`, caption dari data, musik dari `music`, konfeti |

**Skema `scenes`:**

```jsonc
{
  "intro":  { "lines": ["string(1..60)", "..."] },            // 1–4 baris; baris kosong "" = jeda
  "quiz":   { "enabled": true,
              "questions": [ { "q": "string(1..120)",
                               "options": ["string(1..60)"],   // 2–4 opsi
                               "correctIndex": 0 } ] },         // 0–5 pertanyaan
  "letter": { "enabled": true,
              "paragraphs": ["string(1..400)"],                 // 1–8 paragraf, total ≤ 1500 karakter
              "signature": "string(0..60)" },
  "finale": { "headline": "string(1..40)",                      // default "Selamat Ulang Tahun!"
              "polaroidPhotoIndex": 0,
              "polaroidCaption": "string(0..80)" }
}
```

**Catatan teknis:**
- Sumber asli menaruh `correctIndex` di kode klien. Untuk v1 cukup di-ship bersama konten (kuis ini hiburan, bukan keamanan). Jangan memakai kuis untuk membuka konten.
- Repo asal punya berkas lagu dan foto di `public/`. **Jangan disalin.** Musik mengikuti keputusan library + embed.
- Komentar `TODO` di komponen asal (password, sapaan, kuis, surat, foto, audio) menunjukkan persis titik-titik yang harus berubah menjadi data.

---

## 2. Template `anniversary`  (dari repo `anniversary-surprise`)

**Sumber:** satu berkas `index.html` (±35 KB) dengan GSAP 3.12 (+ ScrollTrigger, TextPlugin) dan canvas-confetti yang dimuat dari CDN. Gaya bercerita dengan scroll. Delapan bagian asli:

| # | Scene | ID asal | Isi asal | Opsional? |
|---|---|---|---|---|
| 0 | `loading` | `loading-screen` | layar pemuatan singkat dengan teks | tidak (teks bisa diubah) |
| 1 | `hook` | `hook-screen` | kalimat pancingan sebelum cerita | tidak |
| 2 | `hero` | `hero` | judul, subjudul, tombol mulai | tidak |
| 3 | `timeline` | `timeline` | ±6 momen (judul + teks, bisa dengan foto) | tidak (3–8 momen) |
| 4 | `gallery` | `gallery` | foto dengan caption | **ya** |
| 5 | `letter` | `love-letter` | surat (diketik) | **ya** |
| 6 | `interactive` | `interactive` | satu pertanyaan dengan dua tombol; tombol "tidak" menghindar/bercanda | **ya** |
| 7 | `preClosing` | `pre-closing` | respons setelah pilihan | ikut `interactive` |
| 8 | `closing` | `closing` | ucapan penutup + tanggal + efek | tidak |

**Skema `scenes`:**

```jsonc
{
  "loading":  { "text": "string(1..60)" },
  "hook":     { "text": "string(1..80)", "nickname": "string(0..30)" },
  "hero":     { "title": "string(1..60)", "subtitle": "string(0..140)", "cta": "string(1..24)" },
  "timeline": { "items": [ { "date": "string(0..30)", "title": "string(1..50)",
                             "text": "string(1..260)", "photoIndex": null } ] },   // 3–8 item
  "gallery":  { "enabled": true, "captionsFromPhotos": true },                     // pakai `photos`
  "letter":   { "enabled": true, "text": "string(1..1500)" },
  "interactive": { "enabled": true,
                   "question": "string(1..100)",
                   "yesLabel": "string(1..24)", "noLabel": "string(1..24)",
                   "afterYes": "string(1..120)" },
  "closing":  { "headline": "string(1..50)", "date": "string(0..30)", "message": "string(0..120)" }
}
```

**Catatan teknis:**
- Port ke React/Next: muat GSAP dari **npm** (bukan CDN), daftarkan plugin hanya di klien, bersihkan di `useEffect`/`useGSAP`. Alternatif: tulis ulang dengan Framer Motion + `IntersectionObserver`. Pilih satu yang lebih ringan, tetapi **jangan** memuat dari CDN (CSP) dan **jangan** memuatnya untuk template lain.
- Tinjau kode asal bagian `interactive` dan efek penutup sebelum mem-port; perilaku tombol penghindar harus dipertahankan.
- Aset gambar karakter di folder `image/` repo asal mengandung **karakter pihak lain**; **jangan** dipakai di produk berbayar. Ganti dengan ilustrasi orisinal atau berlisensi.
- Teks surat asal ditulis langsung di JavaScript; menjadi `scenes.letter.text`.

---

## 3. Template `greeting-lite`  (baru, ringan)

Untuk ucapan umum: terima kasih, selamat, maaf, semangat, atau ulang tahun singkat. Sengaja sederhana agar murah dibuat dan cepat dibuka.

| # | Scene | Opsional? | Isi |
|---|---|---|---|
| 0 | `unlock` | bila password | sama seperti template lain |
| 1 | `cover` | tidak | ikon/ilustrasi sesuai `occasion`, judul, nama penerima |
| 2 | `message` | tidak | satu pesan utama (diketik halus) |
| 3 | `photos` | **ya** | satu foto besar atau strip sampai 4 foto |
| 4 | `closing` | tidak | penutup + tanda tangan + credit |

```jsonc
{
  "occasion": "ulang_tahun | anniversary | terima_kasih | selamat | maaf | semangat | custom",
  "cover":   { "title": "string(1..50)" },                      // default dari occasion bila kosong
  "message": { "text": "string(1..900)" },
  "photos":  { "enabled": false },                              // maks 4 foto pada template ini
  "closing": { "text": "string(0..100)", "signature": "string(0..60)" }
}
```

Batas foto pada template ini 4 (bukan 12). Efek (konfeti, partikel) mengikuti `occasion` (mis. tidak ada konfeti untuk `maaf`).

---

## 4. Preset tema (sama untuk semua template)

Lima preset awal; tiap preset mendefinisikan token CSS: `--bg`, `--surface`, `--text`, `--muted`, `--primary`, `--accent`, pasangan font, dan gaya gerak default.

| Preset | Kesan | Gerak default |
|---|---|---|
| `rose` | hangat, romantis, lembut | calm |
| `midnight-gold` | mewah, sinematik, gelap + emas | cinematic |
| `sage` | tenang, natural | calm |
| `sunset` | hangat ceria, jingga-merah muda | playful |
| `ocean` | segar, biru lembut | playful |

Aturan: kontras teks terhadap latar minimal WCAG AA (4,5:1); tiga pasangan font maksimal (serif elegan, sans modern, script romantis hanya untuk judul); font dimuat dengan `next/font` agar tidak ada permintaan ke luar.

---

## 5. Konten demo (wajib fiktif)

Setiap template menyertakan `demoContent` yang dipakai halaman `/demo/[templateId]`, katalog, dan `seed.sql`:
- Nama fiktif netral (mis. "Sari" untuk penerima, "Bimo" untuk pengirim) yang tidak merujuk orang sungguhan.
- Foto: gambar orisinal buatan sendiri atau berlisensi bebas dengan sumber dicatat; tanpa wajah orang nyata kecuali ada izin tertulis.
- Teks: ditulis ulang total, tidak menyalin surat atau pesan dari repo asal.

---

## 6. Checklist sanitasi repo lama (WAJIB sebelum fase 1 selesai)

1. **Buat repo baru** tanpa riwayat git lama. Salin hanya kode komponen yang dibutuhkan, **bukan** folder `public/` atau `image/`.
2. Hapus dari kode seluruh: nama orang nyata, panggilan, tanggal pribadi, lokasi, isi surat, soal kuis, dan teks di `<title>`.
3. Jangan bawa berkas lagu, foto pribadi, atau gambar karakter pihak lain.
4. Cari sisa data: `grep -rniE "<nama-penerima>|<panggilan>|<tanggal-pribadi>" .` dan periksa hasil (isi kata kunci dengan nama, panggilan, dan tanggal yang ada di repo asal).
5. Pastikan git history repo baru bersih: `git log --stat` tidak memuat aset pribadi.
6. **Periksa visibilitas repo lama.** Kedua repo asal dapat di-clone tanpa login, artinya **publik**. Bila berisi surat/foto pribadi, pertimbangkan menjadikannya privat atau menghapus aset dari riwayat; pemilik repo yang memutuskan.
7. Catat sumber dan lisensi setiap aset baru (foto, ilustrasi, font, lagu) di `docs/ASSETS.md`.
