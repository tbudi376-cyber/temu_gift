import type {
  FormStepDefinition,
  TemplateDefinition,
} from "@/templates/types";
import {
  greetingLiteDemoContent,
  greetingLiteDemoMusicTrack,
  greetingLiteDemoPhotoUrls,
} from "./demo";
import {
  greetingLiteContentSchema,
  MAX_GREETING_LITE_PHOTOS,
  type GreetingLiteContent,
} from "./schema";
import { ClosingScene } from "./scenes/ClosingScene";
import { CoverScene } from "./scenes/CoverScene";
import { MessageScene } from "./scenes/MessageScene";
import { PhotosScene } from "./scenes/PhotosScene";

export {
  getGreetingOccasionMeta,
  GREETING_OCCASIONS,
  greetingLiteContentSchema,
  MAX_GREETING_LITE_PHOTOS,
  OCCASION_DEFAULT_TITLES,
  OCCASION_META,
  type GreetingLiteContent,
  type GreetingOccasion,
  type GreetingOccasionMeta,
} from "./schema";
export {
  greetingLiteDemoContent,
  greetingLiteDemoMusicTrack,
  greetingLiteDemoPhotoUrls,
} from "./demo";

const GREETING_LITE_FORM_STEPS: readonly FormStepDefinition[] = [
  {
    id: "identitas",
    title: "Identitas Penerima & Pengirim",
    description:
      "Isi nama penerima dan nama Anda agar sapaan dan penutup terasa personal.",
    adminEditable: true,
    fields: [
      {
        id: "greet-recipient-name",
        name: "recipient.name",
        label: "Nama Penerima",
        type: "text",
        required: true,
        placeholder: "Contoh: Nadia",
        helperText: "Nama utama penerima yang tampil di sampul dan pesan.",
        maxLength: 40,
      },
      {
        id: "greet-recipient-nickname",
        name: "recipient.nickname",
        label: "Nama Panggilan (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Nad",
        helperText: "Kosongkan bila ingin memakai nama utama saja.",
        maxLength: 30,
      },
      {
        id: "greet-sender-name",
        name: "sender.name",
        label: "Nama Pengirim",
        type: "text",
        required: true,
        placeholder: "Contoh: Fajar",
        helperText: "Dipakai sebagai tanda tangan bawaan di bagian penutup.",
        maxLength: 40,
      },
    ],
  },
  {
    id: "ucapan",
    title: "Momen & Isi Ucapan",
    description:
      "Pilih momen ucapan, lalu tulis judul sampul, pesan utama, dan penutup ringkas.",
    adminEditable: true,
    fields: [
      {
        id: "greet-occasion",
        name: "scenes.occasion",
        label: "Jenis Momen Ucapan",
        type: "occasion_picker",
        required: true,
        helperText:
          "Menentukan ikon, judul bawaan, dan nuansa efek penutup (tanpa konfeti untuk ucapan maaf).",
      },
      {
        id: "greet-cover-title",
        name: "scenes.cover.title",
        label: "Judul Sampul (Opsional)",
        type: "text",
        required: false,
        placeholder: "Kosongkan untuk memakai judul bawaan momen",
        helperText:
          "Maksimal 50 karakter. Jika kosong, judul otomatis menyesuaikan momen yang dipilih.",
        maxLength: 50,
      },
      {
        id: "greet-message-text",
        name: "scenes.message.text",
        label: "Pesan Utama",
        type: "textarea",
        required: true,
        placeholder: "Tuliskan ucapan tulus Anda di sini...",
        helperText:
          "Maksimal 900 karakter. Gunakan baris kosong (Enter dua kali) untuk memisahkan paragraf.",
        maxLength: 900,
      },
      {
        id: "greet-closing-text",
        name: "scenes.closing.text",
        label: "Kalimat Penutup (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Semoga hari-harimu selalu terasa ringan.",
        helperText: "Maksimal 100 karakter.",
        maxLength: 100,
      },
      {
        id: "greet-closing-signature",
        name: "scenes.closing.signature",
        label: "Tanda Tangan Penutup (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Dengan tulus, Fajar",
        helperText:
          "Maksimal 60 karakter. Kosongkan untuk memakai 'Dari [Nama Pengirim]'.",
        maxLength: 60,
      },
    ],
  },
  {
    id: "foto",
    title: "Foto Pendukung (Opsional)",
    description:
      "Tambahkan hingga 4 foto pilihan bila ingin melengkapi ucapan Anda.",
    adminEditable: true,
    fields: [
      {
        id: "greet-photos-toggle",
        name: "scenes.photos",
        label: "Tampilkan Bagian Foto",
        type: "photos_toggle",
        required: false,
        helperText:
          "Aktifkan jika ingin menampilkan 1 foto utama atau grid hingga 4 foto setelah pesan.",
      },
      {
        id: "greet-photo-gallery",
        name: "photos",
        label: "Foto Pilihan (Maks 4 Foto)",
        type: "photo_gallery",
        required: false,
        helperText:
          "Format JPG, PNG, atau WebP. Setiap foto dapat diberi keterangan hingga 80 karakter.",
        maxLength: 80,
        maxItems: MAX_GREETING_LITE_PHOTOS,
      },
    ],
  },
  {
    id: "gaya-musik",
    title: "Tema & Musik",
    description:
      "Pilih preset tema warna, gaya gerak, dan musik pengiring yang paling sesuai.",
    adminEditable: true,
    fields: [
      {
        id: "greet-theme-picker",
        name: "theme",
        label: "Tema & Gaya Gerak",
        type: "theme_picker",
        required: true,
        helperText:
          "Semua tema mendukung mode terang maupun gelap dengan kontras nyaman di ponsel.",
      },
      {
        id: "greet-music-picker",
        name: "music",
        label: "Musik Pengiring (Opsional)",
        type: "music_picker",
        required: false,
        helperText:
          "Pilih lagu dari pustaka bebas hak cipta, tempel tautan Spotify/YouTube, atau tanpa musik.",
      },
    ],
  },
  {
    id: "privasi-kirim",
    title: "Privasi, Kontak & Kirim",
    description:
      "Atur kata sandi, tautan kustom, dan kontak pembeli untuk menerima Tautan Kelola, lalu kirim order.",
    adminEditable: false,
    fields: [
      {
        id: "greet-password-pair",
        name: "password",
        label: "Kata Sandi Gift (Opsional)",
        type: "password_pair",
        required: false,
        maxLength: 60,
        helperText:
          "Jika diisi (4–60 karakter), penerima harus memasukkan kata sandi untuk membuka gift.",
      },
      {
        id: "greet-custom-slug",
        name: "customSlug",
        label: "Tautan Kustom (Opsional)",
        type: "custom_slug",
        required: false,
        placeholder: "contoh: terima-kasih-nadia",
        maxLength: 40,
        helperText:
          "Huruf kecil, angka, dan tanda hubung (-). Kosongkan untuk memakai tautan acak.",
      },
      {
        id: "greet-buyer-contact",
        name: "buyerContact",
        label: "Data Kontak Pembeli",
        type: "buyer_contact",
        required: true,
        maxLength: 60,
        helperText:
          "Nomor WhatsApp dipakai untuk mengirim Kode Order dan Tautan Kelola.",
      },
      {
        id: "greet-terms-acceptance",
        name: "acceptedTerms",
        label: "Persetujuan Syarat & Privasi",
        type: "terms_acceptance",
        required: true,
        helperText:
          "Pastikan seluruh foto dan isi ucapan sudah sesuai sebelum melanjutkan ke pembayaran.",
      },
    ],
  },
];

/**
 * Mengembalikan objek awal kosong segar untuk wizard `greeting-lite`
 * yang langsung lulus validasi draf di Apps Script.
 */
export function createEmptyGreetingLiteContent(): GreetingLiteContent {
  return {
    meta: {
      templateId: "greeting-lite",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: "",
      nickname: "",
    },
    sender: {
      name: "",
    },
    music: {
      mode: "none",
    },
    photos: [],
    scenes: {
      occasion: "ulang_tahun",
      cover: {
        title: "",
      },
      message: {
        text: "",
      },
      photos: {
        enabled: false,
      },
      closing: {
        text: "",
        signature: "",
      },
    },
  };
}

/**
 * Definisi template `greeting-lite` yang ringan dan cepat dibuka dengan 4 scene berurutan tetap:
 * cover -> message -> photos (opsional, maks 4 foto) -> closing.
 */
export const greetingLiteTemplate: TemplateDefinition<GreetingLiteContent> = {
  id: "greeting-lite",
  name: "Ucapan Ringkas",
  description:
    "Ucapan personal ringan untuk terima kasih, selamat, maaf, semangat, atau ulang tahun singkat.",
  schemaVersion: 1,
  maxPhotos: MAX_GREETING_LITE_PHOTOS,
  presentation: "steps",
  defaultTheme: {
    presetId: "sage",
    motion: "calm",
  },
  contentSchema: greetingLiteContentSchema,
  scenes: [
    {
      id: "cover",
      label: "Sampul",
      isEnabled: () => true,
      component: CoverScene,
    },
    {
      id: "message",
      label: "Pesan",
      isEnabled: () => true,
      component: MessageScene,
    },
    {
      id: "photos",
      label: "Foto",
      isEnabled: (content) =>
        content.scenes.photos.enabled && content.photos.length > 0,
      component: PhotosScene,
    },
    {
      id: "closing",
      label: "Penutup",
      isEnabled: () => true,
      component: ClosingScene,
    },
  ],
  formSteps: GREETING_LITE_FORM_STEPS,
  createEmptyContent: createEmptyGreetingLiteContent,
  demoContent: greetingLiteDemoContent,
  demoPhotoUrls: greetingLiteDemoPhotoUrls,
  demoMusicTrack: greetingLiteDemoMusicTrack,
};
