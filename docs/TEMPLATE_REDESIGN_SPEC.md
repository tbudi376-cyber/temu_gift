# Spesifikasi Redesign Template — Temu Waktu Gift (Arah A)

**Status:** Rancangan siap eksekusi (Fase 6 — Rombak Visual & Interaksi 3 Template)  
**Keputusan Pemilik:**
1. **Arah A:** Merombak visual, atmosfer, dan interaksi **3 template yang sudah ada** (`birthday-story`, `anniversary`, `greeting-lite`) agar terasa hidup, taktil, dan berkesan — tanpa menambah template ke-4.
2. **Tiap template memiliki nuansa berbeda** yang tetap adaptif terhadap **5 preset tema** (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dan **3 `MotionStyle`** (`calm`, `playful`, `cinematic`).

---

## 1. Prinsip Keras & Batasan (Wajib Dipatuhi)

1. **Zero Breaking Change pada Skema & Backend:**
   - **Tidak mengubah** skema `gift.json` (`templates/*/schema.ts`), `lib/order-schema.ts`, `DynamicForm.tsx`, maupun kode backend `apps-script/` (`@11`).
   - Seluruh demo (`demo-sari-bimo`, `demo-sari-kunci`, `/demo/*`) dan order yang dibuat dari form pembeli saat ini harus langsung tampil dengan desain baru tanpa migrasi data.
2. **Nol Data Pribadi & Nol Aset Pihak Ketiga:**
   - Rombakan hanya mengambil **prinsip desain, tekstur, atmosfer, dan mekanik interaksi** (storybook taktil, amplop segel 3D, peta jalur ekspedisi + stempel, polaroid gosok, transisi siang->malam/lentera, Web Audio SFX, kartu keepsake/boarding pass).
   - **Dilarang keras** menyalin nama, panggilan, cerita, foto, lokasi pribadi, PIN, atau lagu dari proyek referensi mana pun ke dalam repositori.
3. **Nol CDN & Nol Dependensi Berat Baru:**
   - Tidak menambah paket npm baru. Semua efek dibangun dengan **CSS, SVG JSX, Canvas 2D bawaan, Web Audio API bawaan**, `framer-motion` (sudah terpasang), `@/lib/confetti` (sudah bebas `blob:` worker), dan `gsap` lazy khusus `anniversary`.
   - Penambahan font `Fredoka` (`--font-playful`) **wajib** melalui `next/font/google` di `app/layout.tsx` (self-hosted saat build, 0 permintaan ke CDN Google Fonts).
   - **Nol `dangerouslySetInnerHTML`**; seluruh SVG/kartu ditulis sebagai komponen React JSX murni.
4. **Isolasi Chunk GSAP Tetap Terjaga:**
   - `gsap` & `gsap/ScrollTrigger` hanya boleh dimuat secara dinamis (`import(...)`) di dalam `templates/anniversary/`. Halaman `/`, `/demo/birthday-story`, `/demo/greeting-lite`, `/pesan/birthday-story`, `/pesan/greeting-lite`, `/syarat`, `/privasi`, dan `/404.html` wajib memuat **0** chunk GSAP.
5. **Aksesibilitas, Kontras WCAG AA, & `prefers-reduced-motion`:**
   - Semua interaksi unik (amplop segel, gosok polaroid, tombol menghindar, titik pos peta) **wajib** dapat diselesaikan dengan keyboard (`Enter`/`Space`) dan menyediakan aksi langsung (*skip* / *"Buka Langsung"*) agar tidak pernah menjebak pengguna.
   - `prefers-reduced-motion: reduce` mematikan animasi latar (bintang, kunang-kunang, lentera, goyang, flap 3D) dan membuka konten secara langsung.
   - Seluruh kombinasi teks vs latar pada 5 preset tema + fase atmosfer malam wajib memenuhi WCAG AA (`>= 4.5:1` teks normal, `>= 3:1` komponen besar/border) dan target sentuh `>= 44×44px`.
   - Audio & Web Audio SFX hanya boleh berbunyi **setelah interaksi pengguna** dan wajib memiliki tombol mute/unmute yang mudah dijangkau.

---

## 2. Sistem Primitif Taktil Bersama (Adaptif 5 Preset Tema)

Seluruh primitif baru dibangun agar otomatis mengikuti CSS variables preset tema (`--gift-bg`, `--gift-surface`, `--gift-text`, `--gift-muted`, `--gift-primary`, `--gift-on-primary`, `--gift-accent`, `--gift-border`) serta membedakan preset terang (`rose`, `sage`, `sunset`, `ocean`) vs preset gelap (`midnight-gold`).

### 2.1. Web Audio Micro-SFX & Haptic Engine (`lib/sfx.ts` + `components/gift/SoundTogglePill.tsx`)
- **Fungsi murni & aman SSR (`lib/sfx.ts`):**
  - Sintesis nada singkat lewat `AudioContext` + `OscillatorNode` + `GainNode` (tanpa file audio tambahan):
    - `tap` (klik tombol/pos lembut)
    - `stamp` (stempel progres / jawaban benar)
    - `error` (jawaban salah / pos terkunci)
    - `envelopeOpen` (chime lembut saat segel amplop dibuka)
    - `celebrate` (arpeggio hangat saat finale / "Ya")
  - Mendukung getaran ringan opsional (`navigator.vibrate`) dengan `try/catch`.
  - Status mute tersimpan di `localStorage` (`temu_gift_sfx_v1`, default aktif setelah interaksi pertama pengguna) dan fungsi helper murni untuk membaca/menulis preferensi agar dapat diuji Vitest (`tests/sfx.test.ts`).
- **Kontrol UI (`SoundTogglePill.tsx`):**
  - Tombol pil ringkas (`min-h-[44px] min-w-[44px]`, `aria-pressed`, label Bahasa Indonesia `"Matikan efek suara"` / `"Aktifkan efek suara"`) yang diletakkan rapi sejajar dock `MusicPlayer` tanpa menutupi konten utama di `360px`.

### 2.2. Amplop 3D Bersegel (`components/gift/WaxSealEnvelope.tsx`)
- Amplop kertas lipat dengan flap atas berperspektif 3D (`rotateX`), badan amplop SVG JSX, kertas surat bergaris yang meluncur naik saat dibuka, dan tombol segel lilin/hati (`min-h-[56px] min-w-[56px]`, pulse lembut).
- Varian gaya:
  - `playful`: border tinta tegas + shadow solid (untuk `birthday-story`).
  - `romantic`: pinggir elegan + segel hati berkilau hangat (untuk `anniversary`).
  - `stationery`: lipatan kartu ucapan hangat & tenang (untuk `greeting-lite`).
- Keyboard & `prefers-reduced-motion`: klik atau `Enter`/`Space` langsung membuka amplop (tanpa durasi animasi panjang saat `reduced-motion` aktif) dan memanggil `onOpened()`.

### 2.3. Polaroid Interaktif & Gosok (`components/gift/ScratchPolaroid.tsx`)
- Bingkai polaroid putih/kertas sedikit miring (`rotate(-1.5deg)` / `rotate(1.5deg)`), lencana sudut opsional (*badge*), foto `aspect-[4/3]`, dan caption bergaya tulisan tangan (`--font-script`).
- Mode opsional **`scratchable`** (dipakai di `FinaleScene` `birthday-story`):
  - Lapisan `<canvas>` foil lembut menutupi foto; pengguna dapat menggosok dengan jari (`pointermove` / `touch-action: none`) hingga ambang gosokan (mis. ~45%) tercapai, lalu lapisan memudar halus dengan SFX `stamp` dan membuka caption.
  - **Wajib aksesibel:** tombol sekunder kecil tepat di bawah polaroid `"Buka foto langsung"` (untuk pengguna keyboard atau yang tidak ingin menggosok), serta otomatis terbuka langsung bila `prefers-reduced-motion` aktif.

### 2.4. Lapisan Atmosfer Malam (`components/gift/NightAtmosphereLayer.tsx`)
- Komponen `position: fixed; inset: 0; pointer-events: none; z-index: 0` khusus untuk fase malam `anniversary`.
- Ketika `active={true}`, memunculkan gradasi langit malam hangat yang halus (`opacity` transisi `1.2s`), titik bintang berkelip, kunang-kunang (*fireflies*) bergerak pelan, dan lentera SVG melayang naik saat momen klimaks (`releaseLanterns` prop/trigger).
- Saat `prefers-reduced-motion` aktif: tetap menampilkan gradasi langit malam statis (tanpa bintang berkedip, kunang-kunang, atau lentera bergerak).
- **Jaminan Kontras:** Saat fase malam aktif pada preset terang (`rose`, `sage`, `sunset`, `ocean`), kontainer konten di fase malam (Surat, Pertanyaan, Penutup) otomatis menggunakan kartu kertas terang berkontras tinggi atau teks terang (`#FFF5E4`) di atas langit gelap (`#1A182E`) agar keterbacaan selalu `>= 4.5:1`.

### 2.5. Kartu Kenangan Penutup (`components/gift/KeepsakeCard.tsx`)
- Kartu penutup fotogenik khusus untuk di-screenshot penerima di HP (`max-w-[380px]`):
  - **Varian `ticket` (`birthday-story`):** Tiket perayaan ulang tahun bergaris sobekan putus-putus + *notch* setengah lingkaran di kiri/kanan, judul `finale.headline`, nama penerima & pengirim, dan cap stempel dekoratif.
  - **Varian `boarding-pass` (`anniversary`):** *Boarding pass* kenangan dengan header berwarna tema, pasangan `recipient` ↔ `sender`, tanggal `closing.date`, kutipan singkat `closing.message`, *notch* sobekan, dan barcode SVG dekoratif.
  - **Varian `postmark` (`greeting-lite`):** Kartu pos hangat dengan cap stempel pos (*postmark* SVG) berisi label `occasion` & tanda tangan pengirim.

---

## 3. Nuansa Unik per Template

### 3.1. `birthday-story` — *Playful Tactile Storybook & Celebration*
- **Kepribadian Visual:** Ceria, ekspresif, terasa seperti buku stiker & kotak kado fisik.
- **Latar & Permukaan:** Tekstur kertas bertitik halus (*dotted paper* memakai `radial-gradient` berbasis `--gift-text` opacity rendah), border tegas (`2px–2.5px`), tombol stiker *chunky* dengan shadow solid `0 4px 0` yang turun saat ditekan (`active:translate-y-[3px]`).
- **Tipografi:** `--font-playful` (`Fredoka`) untuk judul & tombol utama, `--font-sans` (`Plus Jakarta Sans`) untuk isi, `--font-script` (`Caveat`) untuk catatan polaroid & tanda tangan.
- **Alur 4 Scene (memakai 100% field `BirthdayStoryContent` yang sudah ada):**
  1. **`IntroScene`:** Dibuka dengan **`WaxSealEnvelope` (`variant="playful"`)** + lencana penerima (`Untuk <nickname>`). Setelah segel dibuka (sekaligus memicu `requestStartGiftMusic()` + SFX `envelopeOpen`), baris `scenes.intro.lines` muncul bertahap di atas kartu stiker ceria sebelum tombol lanjut.
  2. **`QuizScene`:** Kartu kuis bergaya kartu permainan *chunky* dengan deretan **stempel progres** (`1..N`) di atas kartu. Opsi berupa tombol taktil; jawaban salah memberi umpan balik goyang singkat + SFX `error`; jawaban benar memberi cap stempel + SFX `stamp`.
  3. **`LetterScene`:** Kertas surat bergaris (`repeating-linear-gradient`) dengan aksen selotip (*washi tape* CSS) di bagian atas, paragraf `scenes.letter.paragraphs` tampil hangat dengan tombol *"Tampilkan semua"* opsional, diakhiri tanda tangan `Caveat`.
  4. **`FinaleScene`:** **`ScratchPolaroid`** (mode gosok + tombol *"Buka foto langsung"*) menampilkan foto polaroid utama + pemilih foto bila `photos.length > 1`, diikuti **`KeepsakeCard` (`variant="ticket"`)** berisi `finale.headline`, tombol *"Putar ulang cerita"*, konfeti lewat `@/lib/confetti`, dan `GiftBrandFooter`.

### 3.2. `anniversary` — *Storybook Expedition + Day-to-Night Romantic Arc*
- **Kepribadian Visual:** Puitis, petualangan kenangan yang hangat di siang hari lalu berubah menjadi malam romantis penuh cahaya lentera di klimaks.
- **Tipografi:** `--font-serif` (`Playfair Display`) untuk judul editorial romantis, `--font-sans` untuk isi, `--font-script` (`Caveat`) untuk tanggal & catatan.
- **Dramaturgi Atmosfer:**
  - **Fase Siang (Hook -> Hero -> Peta Linimasa -> Galeri):** Kertas hangat bertekstur halus sesuai preset tema aktif.
  - **Fase Malam (Surat -> Interaktif -> Penutup):** Saat `LetterSection` masuk viewport (via `IntersectionObserver`), `NightAtmosphereLayer` menyala perlahan — langit berubah gelap hangat berbintang dengan kunang-kunang; saat memilih `"Ya"` di `InteractiveSection` atau mencapai `ClosingSection`, lentera SVG melayang naik.
- **Alur Scroll (GSAP tetap lazy & isolated di `templates/anniversary/`):**
  1. **`HookSection` & `HeroSection`:** Pembuka puitis + progres baca di atas + kartu hero dengan lencana pasangan dan CTA mulai.
  2. **`TimelineSection` (Peta Jalur Pos Kenangan):**
     - Merender `scenes.timeline.items` (`3–8` item) sebagai **jalur ekspedisi berkelok** dengan garis jalur putus-putus (SVG responsif), lencana nomor pos (`1..N`), dan **tracker stempel progres** di bagian atas seksi (`x/N pos terbaca` yang otomatis terisi saat pos terlihat/diketuk).
     - Tiap pos tampil sebagai kartu perjalanan + polaroid kecil miring bila `photoIndex` terisi.
  3. **`GallerySection`:** Grid polaroid miring bergantian dengan lencana nomor kenangan; mempertahankan lightbox aksesibel (`Tab`/`Shift+Tab` trap fokus, `Escape`, `ArrowLeft`/`ArrowRight`).
  4. **`LetterSection` (Masuk Fase Malam):** Diawali **`WaxSealEnvelope` (`variant="romantic"`)** — mengetuk segel hati membuka kertas surat bergaris berkontras tinggi di bawah langit malam berbintang (tetap mempertahankan tombol *"Tampilkan seluruh surat"*).
  5. **`InteractiveSection`:** Pertanyaan romantis di atas kartu kertas malam; tombol **"Tidak"** penghindar tetap ramah touch HP & keyboard (`SAFE_ARENA_SLOTS` yang sudah teruji), sedangkan tombol **"Ya"** memicu SFX `celebrate`, pelepasan lentera naik, dan konfeti `@/lib/confetti`.
  6. **`ClosingSection`:** **`KeepsakeCard` (`variant="boarding-pass"`)** dengan pasangan, `closing.date`, `closing.headline`, `closing.message`, tombol *"Putar ulang cerita"*, dan `GiftBrandFooter`.

### 3.3. `greeting-lite` — *Warm Tactile Stationery & Keepsake Card*
- **Kepribadian Visual:** Hangat, ringkas, tulus seperti kartu ucapan kertas tebal (*artisan stationery*) yang dibuka langsung dari amplop.
- **Batas Ringan Tetap Ditegakkan:** Maksimal 4 scene, **0 GSAP**, maksimal 4 foto, **0 konfeti** untuk `maaf`, `terima_kasih`, dan `custom` (`OCCASION_META.allowConfetti`).
- **Tipografi:** `--font-serif` (`Playfair Display`) untuk sampul & salam, `--font-sans` untuk pesan utama, `--font-script` (`Caveat`) untuk caption polaroid & tanda tangan.
- **Alur 4 Scene:**
  1. **`CoverScene`:** **`WaxSealEnvelope` (`variant="stationery"`)** dengan lencana `occasionMeta.badge` dan judul `cover.title`. Saat segel diketuk, amplop terbuka halus (sekaligus memicu `requestStartGiftMusic()` + SFX lembut) lalu masuk ke pesan.
  2. **`MessageScene`:** Kartu kertas surat bertekstur lembut dengan bingkai sudut kartu pos dan teks `message.text` berjarak baris lega.
  3. **`PhotosScene`:** Galeri **polaroid mini** (1–4 foto) sedikit miring bergantian dengan caption tulisan tangan (`Caveat`) dan fallback ramah bila gambar gagal muat.
  4. **`ClosingScene`:** **`KeepsakeCard` (`variant="postmark"`)** dengan cap stempel pos SVG bertuliskan `occasionMeta.label`, `closing.text`, tanda tangan `Caveat`, konfeti kondisional (`allowConfetti`), dan tombol putar ulang.

---

## 4. Pembaruan `UnlockScene` & Dokumen Desain

- **`components/gift/UnlockScene.tsx`:** Ditingkatkan nuansanya menjadi kartu amplop terkunci yang lebih taktil (ikon gembok/segel di atas kartu kertas, umpan balik goyang halus saat sandi salah + SFX `error`, dan SFX `envelopeOpen` saat terbuka) **tanpa** mengubah kontrak keamanan (`password` tetap diverifikasi server, 0 kebocoran DOM sebelum unlock, tetap mendukung teks bebas selain angka karena password pembeli bisa alfanumerik).
- **`DESIGN.md`:** Setelah implementasi selesai dan lolos audit `impeccable`, tambahkan bagian ringkas yang mendokumentasikan font `--font-playful` (`Fredoka`) dan 5 primitif taktil baru (`WaxSealEnvelope`, `ScratchPolaroid`, `NightAtmosphereLayer`, `KeepsakeCard`, `SoundTogglePill`) sambil tetap merujuk penuh 5 preset tema `docs/TEMPLATES.md §4`.

---

## 5. Kriteria Selesai (Definition of Done)

1. Ketiga template (`/demo/birthday-story`, `/demo/anniversary`, `/demo/greeting-lite`) dan `/g/demo-sari-bimo` serta `/g/demo-sari-kunci` memiliki karakter visual & interaksi berbeda yang jauh lebih hidup, tidak terasa flat, dan tetap bersih di `360×800` maupun `1280×800`.
2. Seluruh 5 preset tema (`rose`, `midnight-gold`, `sage`, `sunset`, `ocean`) dan `prefers-reduced-motion` lulus cek kontras WCAG AA dan tanpa horizontal overflow.
3. `apps-script/` tidak berubah dan seluruh tes Apps Script (`19 file / 347 tes`) tetap hijau.
4. Frontend lulus `npm run lint`, `npx tsc --noEmit`, `npm run test` (termasuk unit test baru untuk `lib/sfx.ts` & helper primitif), dan `npx next build --webpack` (`19/19` rute statis).
5. Isolasi chunk GSAP tetap terjaga (`0` chunk GSAP pada `birthday-story`, `greeting-lite`, `/`, `/404.html`, `/syarat`, `/privasi`), `0` Google Fonts CDN, `0` `dangerouslySetInnerHTML`, `0` data pribadi.
6. Verifikasi Playwright MCP pada `out/` lokal ber-CSP ketat ([public/_headers](file:///sdcard/temu_gift/public/_headers)) untuk `/`, `/demo/birthday-story`, `/demo/anniversary`, `/demo/greeting-lite`, dan `/g/demo-sari-kunci` menghasilkan **0 console error**, **0 warning**, dan **0 horizontal overflow**.
