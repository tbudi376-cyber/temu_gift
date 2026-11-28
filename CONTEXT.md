# Temu Waktu Gift

Lini produk hadiah digital personal berbasis tautan di bawah brand payung **Temu Waktu**. Pembeli menyusun konten hadiah melalui formulir tanpa akun, menyelesaikan pembayaran satu paket, lalu admin meninjau dan mengaktifkan tautan pribadi untuk dibagikan ke penerima.

## Peran

**Pembeli**:
Orang yang memesan dan menyusun isi gift untuk diberikan kepada orang lain tanpa perlu membuat akun.
_Avoid_: User, customer, klien, akun pembeli

**Penerima**:
Orang yang menerima dan membuka tautan gift untuk menikmati pengalaman kejutan.
_Avoid_: Viewer, tamu, audiens, user

**Admin**:
Pemilik atau pengelola tepercaya yang memverifikasi pembayaran, meninjau konten, serta mengelola siklus hidup order dan gift.
_Avoid_: Operator, moderator, superadmin

## Produk & Konten

**Gift**:
Hadiah digital personal berbentuk pengalaman halaman web bertahap yang dapat dibuka melalui satu tautan pribadi.
_Avoid_: Kartu ucapan, undangan, halaman kejutan, proyek

**Template**:
Cetak biru pengalaman gift dengan struktur dan urutan scene tetap yang dapat diisi konten personal oleh pembeli (seperti `birthday-story`, `anniversary`, dan `greeting-lite`).
_Avoid_: Desain, layout, format, jenis kartu

**Scene**:
Satu tahap atau bagian berurutan di dalam sebuah template (misalnya pembuka, kuis, surat, galeri, penutup); beberapa bersifat opsional dan dapat dimatikan pembeli, tetapi urutannya tidak dapat diubah.
_Avoid_: Slide, halaman, step, blok, widget

**Tema**:
Kombinasi gaya visual preset yang mencakup palet warna, pasangan huruf, dan gaya gerak (`calm`, `playful`, `cinematic`) yang berlaku seragam di seluruh template.
_Avoid_: Skin, warna, palet, gaya, stylesheet

**Paket**:
Penawaran tunggal sekali bayar per tautan gift yang mencakup kuota fitur standar dan masa aktif tetap, tanpa tingkatan tier.
_Avoid_: Plan, tier, langganan, subscription

## Pemesanan & Akses

**Order**:
Catatan pesanan pembuatan satu gift yang melacak perjalanan dari draf, menunggu pembayaran, peninjauan, hingga aktivasi, penolakan, atau penghapusan.
_Avoid_: Transaksi, pembelian, invoice, permintaan

**Kode Order**:
Pengenal unik sebuah order berformat `TW-XXXXXXXX` yang dipakai untuk konfirmasi pembayaran, rujukan admin, dan pelacakan status tanpa membocorkan isi gift.
_Avoid_: Order ID, nomor resi, nomor invoice, referensi

**Tautan Kelola**:
Tautan pribadi bertoken rahasia yang diberikan kepada pembeli untuk melanjutkan pengisian draf, melihat preview, dan mengunggah bukti pembayaran selama order belum aktif.
_Avoid_: Link edit, dashboard pembeli, magic link, link akun

**Preview**:
Tampilan penuh isi gift yang diberi watermark dan penanda belum aktif, digunakan pembeli dan admin untuk memeriksa hasil sebelum aktivasi tanpa dapat dipakai sebagai gift final.
_Avoid_: Demo, pratinjau publik, draft view

**Unlock Token**:
Bukti verifikasi sementara bagi penerima yang telah memasukkan password gift dengan benar agar konten gift dapat diakses selama sesi berlangsung.
_Avoid_: Session cookie, access token, kunci admin, manage token

## Siklus Hidup

**Masa Aktif**:
Rentang waktu sejak gift disetujui dan diaktifkan (standar 1 tahun) selama tautan gift dapat dibuka oleh penerima.
_Avoid_: Masa berlaku akun, durasi langganan, kontrak

**Masa Tenggang**:
Rentang waktu setelah masa aktif berakhir (standar 30 hari) ketika gift tidak lagi dapat dibuka penerima, namun masih dapat diperpanjang oleh admin sebelum konten dan data pribadinya dihapus permanen.
_Avoid_: Grace period akun, masa arsip, masa kedaluwarsa draf
