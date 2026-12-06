import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocumentLayout } from "@/components/marketing/LegalDocumentLayout";
import {
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";

const TERMS_TITLE = "Syarat Layanan (Draf) — Temu Waktu Gift";
const TERMS_DESCRIPTION =
  "Kerangka draf Syarat Layanan Temu Waktu Gift mengenai kepemilikan konten, larangan isi, moderasi admin, masa aktif 1 tahun, masa tenggang 30 hari, pengembalian dana, dan pelaporan.";

export const metadata: Metadata = {
  title: TERMS_TITLE,
  description: TERMS_DESCRIPTION,
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Temu Waktu Gift",
    title: TERMS_TITLE,
    description: TERMS_DESCRIPTION,
    images: [
      {
        url: OG_DEFAULT_IMAGE_PATH,
        width: OG_DEFAULT_IMAGE_WIDTH,
        height: OG_DEFAULT_IMAGE_HEIGHT,
        alt: TERMS_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TERMS_TITLE,
    description: TERMS_DESCRIPTION,
    images: [OG_DEFAULT_IMAGE_PATH],
  },
};

export default function SyaratPage() {
  return (
    <LegalDocumentLayout
      title="Syarat Layanan (Draf)"
      subtitle="Ketentuan penggunaan layanan pembuatan dan pengiriman tautan hadiah digital di Temu Waktu Gift."
      activePath="/syarat"
    >
      <section aria-labelledby="tos-ruang-lingkup" className="space-y-2.5">
        <h2
          id="tos-ruang-lingkup"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          1. Ruang Lingkup Layanan
        </h2>
        <p>
          Temu Waktu Gift adalah lini hadiah digital personal berbasis tautan di
          bawah brand Temu Waktu. Pembeli dapat menyusun konten hadiah melalui
          formulir tanpa akun, meninjau preview, menyelesaikan pembayaran satu
          paket, lalu menerima tautan pribadi setelah order ditinjau dan
          diaktifkan oleh admin.
        </p>
      </section>

      <section aria-labelledby="tos-kepemilikan" className="space-y-2.5">
        <h2
          id="tos-kepemilikan"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          2. Kepemilikan dan Izin Konten
        </h2>
        <p>
          Dengan mengirimkan order, pembeli menyatakan dan menjamin bahwa
          seluruh teks, foto kenangan, petunjuk kata sandi, serta tautan embed
          musik yang dimasukkan merupakan karya milik sendiri atau telah
          memperoleh izin penggunaan yang sah dari pemegang hak dan pihak yang
          terfoto.
        </p>
      </section>

      <section aria-labelledby="tos-larangan" className="space-y-2.5">
        <h2
          id="tos-larangan"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          3. Konten dan Penggunaan yang Dilarang
        </h2>
        <p>
          Pembeli dilarang keras mengunggah atau membagikan konten yang
          mengandung:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Pelecehan, intimidasi, penguntitan, atau perundungan.</li>
          <li>Ancaman kekerasan, pemerasan, atau penyebaran data pribadi orang lain tanpa hak.</li>
          <li>Konten dewasa, pornografi, atau materi tidak senonoh.</li>
          <li>Ujaran kebencian, diskriminasi, atau penghinaan terhadap individu maupun kelompok.</li>
          <li>Foto atau rekaman orang lain tanpa izin yang sah.</li>
          <li>Tautan berbahaya, spam, atau penipuan yang mengatasnamakan pihak lain.</li>
        </ul>
      </section>

      <section aria-labelledby="tos-moderasi" className="space-y-2.5">
        <h2
          id="tos-moderasi"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          4. Hak Peninjauan dan Moderasi Admin
        </h2>
        <p>
          Setiap order ditinjau secara manual oleh admin sebelum tautan gift
          diaktifkan. Admin berhak:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Menolak pengajuan order disertai alasan perbaikan apabila ditemukan
            ketidaksesuaian konten atau bukti pembayaran.
          </li>
          <li>
            Menangguhkan akses (<em>suspended</em>) terhadap gift yang sedang
            aktif bila ditemukan indikasi pelanggaran atau laporan dari penerima.
          </li>
          <li>
            Menghapus gift secara permanen beserta file terkait tanpa kewajiban
            memulihkan akses bila pelanggaran terbukti.
          </li>
        </ul>
      </section>

      <section aria-labelledby="tos-masa-aktif" className="space-y-2.5">
        <h2
          id="tos-masa-aktif"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          5. Masa Aktif, Masa Tenggang, dan Kedaluwarsa Draf
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Draf belum aktif:</strong> order yang masih berstatus draf
            atau menunggu pembayaran disimpan sementara selama batas simpan draf
            (standar 7 hari) sebelum dihapus otomatis oleh sistem pembersihan
            harian.
          </li>
          <li>
            <strong>Masa aktif gift:</strong> standar berlaku selama 1 tahun
            (365 hari) sejak tanggal persetujuan dan aktivasi oleh admin.
          </li>
          <li>
            <strong>Masa tenggang:</strong> setelah masa aktif berakhir, gift
            memasuki masa tenggang standar 30 hari. Selama masa tenggang, tautan
            tidak dapat dibuka oleh penerima, namun pembeli masih dapat
            menghubungi admin untuk memperpanjang masa aktif sebelum konten dan
            data pribadi dihapus permanen.
          </li>
        </ul>
      </section>

      <section aria-labelledby="tos-refund" className="space-y-2.5">
        <h2
          id="tos-refund"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          6. Kebijakan Pengembalian Dana (Draf)
        </h2>
        <p>
          Layanan Temu Waktu Gift menggunakan sistem satu paket sekali bayar per
          tautan. Pembayaran yang telah diverifikasi dan diproses menjadi gift
          berstatus aktif tidak dapat dikembalikan (<em>non-refundable</em>),
          kecuali terjadi kegagalan sistem atau kesalahan layanan yang berasal
          dari pihak Temu Waktu Gift. Ketentuan rinci pengembalian dana ini
          masih berstatus draf untuk keputusan final pemilik sebelum rilis
          penuh.
        </p>
      </section>

      <section aria-labelledby="tos-tanggung-jawab" className="space-y-2.5">
        <h2
          id="tos-tanggung-jawab"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          7. Batas Tanggung Jawab
        </h2>
        <p>
          Pembeli bertanggung jawab penuh atas kebenaran isi konten yang dikirim,
          ketepatan penulisan kontak WhatsApp, serta kerahasiaan Tautan Kelola
          dan kata sandi gift. Temu Waktu Gift tidak bertanggung jawab atas
          sengketa pribadi antara pembeli dan penerima maupun gangguan sementara
          dari penyedia infrastruktur pihak ketiga.
        </p>
      </section>

      <section aria-labelledby="tos-lapor" className="space-y-2.5">
        <h2
          id="tos-lapor"
          className="font-serif text-xl font-semibold text-[var(--text)]"
        >
          8. Mekanisme Pelaporan Pelanggaran
        </h2>
        <p>
          Penerima atau pihak yang merasa dirugikan oleh isi sebuah gift dapat
          langsung menekan tombol <strong>&ldquo;Laporkan&rdquo;</strong> di
          bagian bawah halaman gift (rute{" "}
          <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-sm">
            /g
          </code>
          ) atau menghubungi admin melalui tautan WhatsApp bantuan pada bagian
          bawah situs ini dengan menyertakan tautan gift atau Kode Order terkait.
        </p>
        <p className="text-sm text-[var(--muted)]">
          Untuk memahami cara penyimpanan foto kenangan dan data order, buka
          dokumen pendamping berikut:
        </p>
        <div>
          <Link
            href="/privasi"
            className="-mx-1 inline-flex min-h-[44px] items-center rounded-lg px-1 font-medium text-[var(--primary)] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Baca Kebijakan Privasi (Draf)
          </Link>
        </div>
      </section>
    </LegalDocumentLayout>
  );
}
