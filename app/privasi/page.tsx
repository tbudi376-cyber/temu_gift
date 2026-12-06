import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocumentLayout } from "@/components/marketing/LegalDocumentLayout";
import {
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";

const PRIVACY_TITLE = "Kebijakan Privasi (Draf) — Temu Waktu Gift";
const PRIVACY_DESCRIPTION =
  "Kerangka draf Kebijakan Privasi Temu Waktu Gift: data yang dikumpulkan, keterbukaan teknis foto di Google Drive dan kata sandi, bukti bayar privat, masa simpan, pihak ketiga, dan hak penghapusan data.";

export const metadata: Metadata = {
  title: PRIVACY_TITLE,
  description: PRIVACY_DESCRIPTION,
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Temu Waktu Gift",
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    images: [
      {
        url: OG_DEFAULT_IMAGE_PATH,
        width: OG_DEFAULT_IMAGE_WIDTH,
        height: OG_DEFAULT_IMAGE_HEIGHT,
        alt: PRIVACY_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PRIVACY_TITLE,
    description: PRIVACY_DESCRIPTION,
    images: [OG_DEFAULT_IMAGE_PATH],
  },
};

export default function PrivasiPage() {
  return (
    <LegalDocumentLayout
      title="Kebijakan Privasi (Draf)"
      subtitle="Penjelasan jujur mengenai data yang kami kumpulkan, cara penyimpanan foto dan bukti pembayaran, serta kendali pembeli atas datanya."
      activePath="/privasi"
    >
      <section aria-labelledby="priv-data" className="space-y-2.5">
        <h2
          id="priv-data"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          1. Data yang Dikumpulkan dan Tujuannya
        </h2>
        <p>
          Temu Waktu Gift hanya mengumpulkan data yang diperlukan untuk menyusun,
          memverifikasi, dan menyajikan gift Anda:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Kontak pembeli:</strong> nama dan nomor WhatsApp pembeli
            untuk keperluan komunikasi Kode Order, Tautan Kelola, dan verifikasi
            pembayaran.
          </li>
          <li>
            <strong>Konten gift:</strong> nama penerima, nama pengirim, teks
            cerita, soal kuis, surat, tema visual, pilihan musik, serta hash kata
            sandi dan petunjuknya (jika pembeli mengaktifkan kata sandi).
          </li>
          <li>
            <strong>Foto kenangan:</strong> gambar yang diunggah pembeli untuk
            ditampilkan di dalam scene template.
          </li>
          <li>
            <strong>Bukti pembayaran:</strong> gambar bukti transfer atau QRIS
            untuk verifikasi manual oleh admin sebelum aktivasi.
          </li>
          <li>
            <strong>Penghitung pembukaan halaman:</strong> jumlah pembukaan serta
            waktu buka pertama dan terakhir gift (versi awal tidak memasang
            pelacakan atau analytics pihak ketiga).
          </li>
        </ul>
      </section>

      <section aria-labelledby="priv-foto-drive" className="space-y-2.5">
        <h2
          id="priv-foto-drive"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          2. Keterbukaan Teknis: Foto di Google Drive dan Kata Sandi
        </h2>
        <p>
          Kami berkomitmen menjelaskan arsitektur penyimpanan foto secara apa
          adanya agar pembeli dapat mengambil keputusan dengan sadar:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Foto kenangan gift disimpan di Google Drive dan disajikan melalui
            tautan Google Drive ber-ID file acak yang panjang. Secara teknis,
            siapa pun yang mengetahui ID file tersebut dapat membuka gambar
            terkait secara langsung.
          </li>
          <li>
            Apabila pembeli mengaktifkan kata sandi pada gift,{" "}
            <strong>
              ID file foto maupun seluruh isi konten gift tidak dikirim ke
              browser sebelum kata sandi dibuka dan diverifikasi dengan benar di
              server
            </strong>
            .
          </li>
          <li>
            Halaman gift, preview, pelacakan, dan pengelolaan ditandai{" "}
            <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-sm">
              noindex, nofollow
            </code>{" "}
            agar tidak diindeks oleh mesin pencari, serta memakai pratinjau
            tautan (Open Graph) generik tanpa membocorkan foto atau nama isi
            gift.
          </li>
        </ul>
      </section>

      <section aria-labelledby="priv-bukti-bayar" className="space-y-2.5">
        <h2
          id="priv-bukti-bayar"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          3. Penyimpanan Bukti Pembayaran Secara Privat
        </h2>
        <p>
          Gambar bukti pembayaran yang diunggah pembeli{" "}
          <strong>
            disimpan di folder Google Drive terpisah yang tidak dibagikan ke
            publik
          </strong>{" "}
          dan hanya dapat diakses oleh akun admin untuk keperluan verifikasi
          pembayaran.
        </p>
      </section>

      <section aria-labelledby="priv-akses" className="space-y-2.5">
        <h2
          id="priv-akses"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          4. Siapa yang Dapat Mengakses Data
        </h2>
        <p>
          Hanya admin (pengelola resmi Temu Waktu Gift dengan akun Google yang
          dilindungi verifikasi dua langkah) yang dapat mengakses spreadsheet
          order dan folder bukti pembayaran untuk keperluan verifikasi order,
          moderasi konten, penanganan laporan, dan perpanjangan masa aktif.
          Tautan Kelola pembeli dilindungi token rahasia acak yang disimpan di
          server dalam bentuk nilai hash.
        </p>
      </section>

      <section aria-labelledby="priv-retensi" className="space-y-2.5">
        <h2
          id="priv-retensi"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          5. Lama Penyimpanan dan Penghapusan Permanen
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Draf kedaluwarsa (7 hari):</strong> order berstatus draf
            atau menunggu pembayaran yang melewati batas penyimpanan draf akan
            dihapus otomatis beserta file fotonya.
          </li>
          <li>
            <strong>Masa aktif 1 tahun + masa tenggang 30 hari:</strong> setelah
            masa aktif berakhir dan masa tenggang 30 hari terlewati tanpa
            perpanjangan, sistem pembersihan harian menghapus permanen seluruh
            file Google Drive terkait serta mengosongkan konten gift, kata
            sandi, dan nomor WhatsApp pembeli pada baris order.
          </li>
        </ul>
      </section>

      <section aria-labelledby="priv-pihak-ketiga" className="space-y-2.5">
        <h2
          id="priv-pihak-ketiga"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          6. Layanan Pihak Ketiga yang Digunakan
        </h2>
        <p>
          Untuk mengoperasikan layanan ini, data diproses melalui penyedia
          berikut:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Cloudflare Pages:</strong> menayangkan aset situs statis dan
            pengaturan header keamanan.
          </li>
          <li>
            <strong>Cloudflare Turnstile (opsional):</strong> perlindungan
            anti-bot saat memulai pembuatan order baru atau mengirim laporan
            pelanggaran apabila diaktifkan pada konfigurasi layanan.
          </li>
          <li>
            <strong>Google Apps Script, Google Sheets, dan Google Drive:</strong>{" "}
            memproses permintaan API, menyimpan catatan order dan konten gift,
            serta menyimpan foto dan bukti pembayaran.
          </li>
        </ul>
      </section>

      <section aria-labelledby="priv-hak" className="space-y-2.5">
        <h2
          id="priv-hak"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          7. Hak Pembeli untuk Meminta Penghapusan Lebih Awal
        </h2>
        <p>
          Pembeli berhak meminta perbaikan atau penghapusan permanen konten gift
          beserta data pribadinya kapan saja sebelum masa aktif berakhir dengan
          menghubungi admin melalui WhatsApp bantuan yang tercantum di footer
          dan menyertakan Kode Order terkait. Permintaan penghapusan dicatat di
          log audit internal admin.
        </p>
        <p className="text-sm text-[var(--muted)]">
          Untuk mengetahui ketentuan penggunaan konten dan cara pelaporan, buka
          dokumen pendamping berikut:
        </p>
        <div>
          <Link
            href="/syarat"
            className="-mx-1 inline-flex min-h-[44px] items-center rounded-lg px-1 font-medium text-[var(--primary)] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Baca Syarat Layanan (Draf)
          </Link>
        </div>
      </section>
    </LegalDocumentLayout>
  );
}
