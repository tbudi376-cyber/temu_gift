import { normalizeWhatsappNumber } from "@/lib/order-schema";

export interface LandingStep {
  number: string;
  title: string;
  description: string;
}

export interface LandingFaq {
  question: string;
  answer: string;
}

const DEFAULT_ADMIN_SUPPORT_MESSAGE =
  "Halo Admin Temu Waktu, saya ingin bertanya tentang Temu Waktu Gift.";

export const LANDING_STEPS: readonly LandingStep[] = [
  {
    number: "01",
    title: "Pilih Template & Isi Konten",
    description:
      "Pilih salah satu template gift yang paling pas, lalu isi kata-kata, foto kenangan, musik, dan tema langsung tanpa perlu membuat akun.",
  },
  {
    number: "02",
    title: "Cek Preview & Bayar Satu Paket",
    description:
      "Tinjau tampilan gift lewat preview pribadi, simpan Kode Order dan Tautan Kelola, lalu selesaikan pembayaran satu paket lewat QRIS atau transfer.",
  },
  {
    number: "03",
    title: "Admin Aktifkan & Bagikan ke Penerima",
    description:
      "Setelah bukti bayar ditinjau dan disetujui admin, tautan pribadi gift langsung aktif dan siap Anda bagikan ke penerima.",
  },
];

export const PACKAGE_BENEFITS: readonly string[] = [
  "Masa aktif 1 tahun sejak gift disetujui dan diaktifkan admin",
  "Hingga 12 foto kenangan sesuai batas tiap template",
  "Musik dari library bawaan bebas royalti atau embed resmi Spotify & YouTube",
  "Password opsional beserta petunjuk untuk menjaga privasi penerima",
  "Custom slug pribadi atau tautan acak otomatis",
  "Penghitung dibuka untuk melihat berapa kali gift dinikmati penerima",
];

export const LANDING_FAQS: readonly LandingFaq[] = [
  {
    question: "Apakah pembeli harus membuat akun sebelum memesan gift?",
    answer:
      "Tidak perlu. Anda cukup memilih template lalu langsung mengisi draf. Setelah dikirim, Anda mendapat Kode Order dan Tautan Kelola rahasia untuk melanjutkan pengisian atau mengunggah bukti pembayaran.",
  },
  {
    question: "Bagaimana alur pembayaran dan aktivasi order?",
    answer:
      "Temu Waktu Gift memakai sistem satu paket sekali bayar per tautan. Setelah mengirim order, silakan bayar manual lewat QRIS atau transfer sesuai instruksi, unggah bukti bayar di Tautan Kelola, lalu admin meninjau dan mengaktifkan gift Anda.",
  },
  {
    question: "Bisakah saya melihat hasilnya dulu dan mengedit sebelum aktif?",
    answer:
      "Bisa. Lewat Tautan Kelola, Anda bisa membuka Preview ber-watermark kapan saja dan mengubah teks, foto, musik, atau tema selama order belum diaktifkan admin.",
  },
  {
    question: "Berapa lama masa aktif dan masa tenggang sebuah gift?",
    answer:
      "Standar masa aktif gift adalah 1 tahun sejak tanggal aktivasi. Setelah berakhir, tersedia masa tenggang 30 hari sebelum konten dan data pribadi dihapus permanen bila tidak diperpanjang.",
  },
  {
    question: "Apakah tautan gift bisa diberi password dan custom slug?",
    answer:
      "Ya. Anda bisa menambahkan password opsional lengkap dengan petunjuknya agar hanya penerima yang bisa membuka gift, serta memilih custom slug pribadi selama belum dipakai order lain.",
  },
  {
    question: "Bagaimana jika saya butuh bantuan admin atau ada kendala pada gift?",
    answer:
      "Anda dapat menghubungi admin lewat WhatsApp dengan menyertakan Kode Order. Pada halaman gift juga tersedia tombol laporan agar konten bermasalah dapat segera ditindaklanjuti.",
  },
];

/**
 * Membangun tautan WhatsApp bantuan admin atau null bila nomor WhatsApp admin tidak valid.
 */
export function buildAdminSupportWhatsappUrl(
  adminWa: string,
  message?: string,
): string | null {
  const normalized = normalizeWhatsappNumber(adminWa);
  if (!normalized) {
    return null;
  }

  const trimmedMessage = message?.trim() ?? "";
  const text = trimmedMessage || DEFAULT_ADMIN_SUPPORT_MESSAGE;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/**
 * Memformat durasi masa aktif dalam hari menjadi label ramah pembaca.
 */
export function formatActiveDurationLabel(activeDays: number): string {
  if (!Number.isFinite(activeDays) || activeDays <= 0) {
    return "1 tahun (365 hari)";
  }
  const days = Math.round(activeDays);
  if (days <= 0) {
    return "1 tahun (365 hari)";
  }
  if (days === 365) {
    return "1 tahun (365 hari)";
  }
  return `${days} hari`;
}
