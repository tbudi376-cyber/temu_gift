import type { ComponentType } from "react";
import type {
  FormStepDefinition,
  SceneProps,
  TemplateDefinition,
} from "@/templates/types";
import {
  anniversaryDemoContent,
  anniversaryDemoMusicTrack,
  anniversaryDemoPhotoUrls,
} from "./demo";
import {
  anniversaryContentSchema,
  MAX_ANNIVERSARY_PHOTOS,
  MAX_ANNIVERSARY_TIMELINE_ITEMS,
  type AnniversaryContent,
} from "./schema";
import { AnniversaryScrollLoader } from "./scenes/AnniversaryScrollLoader";

export {
  anniversaryContentSchema,
  MAX_ANNIVERSARY_PHOTOS,
  MAX_ANNIVERSARY_TIMELINE_ITEMS,
  MIN_ANNIVERSARY_TIMELINE_ITEMS,
  type AnniversaryContent,
  type AnniversaryTimelineItem,
} from "./schema";
export {
  anniversaryDemoContent,
  anniversaryDemoMusicTrack,
  anniversaryDemoPhotoUrls,
} from "./demo";

const ScrollScenePlaceholder: ComponentType<SceneProps<AnniversaryContent>> =
  () => null;

const ANNIVERSARY_FORM_STEPS: readonly FormStepDefinition[] = [
  {
    id: "identitas",
    title: "Identitas Penerima & Pengirim",
    description:
      "Isi nama penerima dan nama Anda sebagai pengirim agar setiap sapaan terasa personal.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-recipient-name",
        name: "recipient.name",
        label: "Nama Penerima",
        type: "text",
        required: true,
        placeholder: "Contoh: Rani",
        helperText: "Nama utama penerima yang tampil pada cerita dan surat.",
        maxLength: 40,
      },
      {
        id: "anniv-recipient-nickname",
        name: "recipient.nickname",
        label: "Nama Panggilan (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Ran",
        helperText:
          "Boleh dikosongkan bila ingin memakai nama penerima saja.",
        maxLength: 30,
      },
      {
        id: "anniv-sender-name",
        name: "sender.name",
        label: "Nama Pengirim",
        type: "text",
        required: true,
        placeholder: "Contoh: Dito",
        helperText: "Nama Anda atau panggilan pengirim di bagian penutup.",
        maxLength: 40,
      },
    ],
  },
  {
    id: "pembuka-hero",
    title: "Pembuka & Layar Utama",
    description:
      "Atur teks layar pemuatan, sapaan pancingan awal, serta judul besar di pembuka cerita.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-loading-text",
        name: "scenes.loading.text",
        label: "Teks Layar Muat",
        type: "text",
        required: true,
        placeholder: "Membuka lembar kenangan kita...",
        helperText: "Muncul singkat saat gift dibuka pertama kali.",
        maxLength: 60,
      },
      {
        id: "anniv-hook-text",
        name: "scenes.hook.text",
        label: "Kalimat Pancingan (Hook)",
        type: "text",
        required: true,
        placeholder: "Sudah siap menelusuri jejak kecil dua tahun ini?",
        helperText: "Kalimat pembuka sebelum penerima mengetuk Mulai Cerita.",
        maxLength: 80,
      },
      {
        id: "anniv-hook-nickname",
        name: "scenes.hook.nickname",
        label: "Panggilan Khusus di Pembuka (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Ran",
        helperText:
          "Kosongkan untuk memakai nama panggilan atau nama utama penerima.",
        maxLength: 30,
      },
      {
        id: "anniv-hero-title",
        name: "scenes.hero.title",
        label: "Judul Cerita (Hero)",
        type: "text",
        required: true,
        placeholder: "Contoh: Dua Tahun Berjalan Bersama",
        helperText: "Judul utama di bagian atas halaman cerita scroll.",
        maxLength: 60,
      },
      {
        id: "anniv-hero-subtitle",
        name: "scenes.hero.subtitle",
        label: "Subjudul Pembuka (Opsional)",
        type: "textarea",
        required: false,
        placeholder:
          "Cerita singkat yang merangkum suasana perjalanan kalian...",
        helperText: "Teks pengantar lembut tepat di bawah judul cerita.",
        maxLength: 140,
      },
      {
        id: "anniv-hero-cta",
        name: "scenes.hero.cta",
        label: "Teks Tombol Mulai",
        type: "text",
        required: true,
        placeholder: "Telusuri Cerita",
        helperText: "Tombol untuk menggulir langsung menuju linimasa momen.",
        maxLength: 24,
      },
    ],
  },
  {
    id: "linimasa",
    title: "Linimasa Momen",
    description:
      "Catat 3 sampai 8 momen berkesan beserta tanggal dan foto pendukung opsional.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-timeline-editor",
        name: "scenes.timeline",
        label: "Daftar Momen Linimasa (3–8 momen)",
        type: "timeline_editor",
        required: true,
        helperText:
          "Setiap momen memiliki tanggal opsional, judul (maks 50 karakter), cerita (maks 260 karakter), dan foto opsional.",
        maxLength: 260,
        maxItems: MAX_ANNIVERSARY_TIMELINE_ITEMS,
      },
    ],
  },
  {
    id: "galeri-foto",
    title: "Galeri Foto Kenangan",
    description:
      "Unggah hingga 12 foto kenangan dan tentukan apakah bagian galeri penuh ikut ditampilkan.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-photo-gallery",
        name: "photos",
        label: "Foto Kenangan",
        type: "photo_gallery",
        required: false,
        helperText:
          "Format JPG, PNG, atau WebP (maks 12 foto). Setiap foto bisa diberi keterangan hingga 80 karakter.",
        maxLength: 80,
        maxItems: MAX_ANNIVERSARY_PHOTOS,
      },
      {
        id: "anniv-gallery-toggle",
        name: "scenes.gallery",
        label: "Pengaturan Galeri Foto",
        type: "gallery_toggle",
        required: false,
        helperText:
          "Tampilkan grid galeri beserta pratinjau lightbox dan keterangan foto.",
      },
    ],
  },
  {
    id: "surat-interaktif",
    title: "Surat & Pertanyaan Interaktif",
    description:
      "Tuliskan surat pribadi dan tambahkan pertanyaan penutup dengan tombol penghindar yang menggemaskan.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-letter-text-editor",
        name: "scenes.letter",
        label: "Surat Pribadi (Opsional)",
        type: "letter_text_editor",
        required: false,
        helperText:
          "Maksimal 1.500 karakter. Gunakan baris kosong untuk memisahkan paragraf.",
        maxLength: 1500,
      },
      {
        id: "anniv-interactive-editor",
        name: "scenes.interactive",
        label: "Pertanyaan Interaktif (Opsional)",
        type: "interactive_editor",
        required: false,
        helperText:
          "Aktifkan untuk menampilkan pertanyaan dengan tombol Ya dan tombol Tidak yang menghindar.",
        maxLength: 120,
      },
    ],
  },
  {
    id: "penutup-gaya",
    title: "Penutup, Tema & Musik",
    description:
      "Lengkapi ucapan penutup, lalu pilih preset tema, gaya gerak, dan musik latar.",
    adminEditable: true,
    fields: [
      {
        id: "anniv-closing-headline",
        name: "scenes.closing.headline",
        label: "Judul Penutup",
        type: "text",
        required: true,
        placeholder: "Contoh: Untuk Tahun-Tahun Berikutnya",
        helperText: "Judul utama yang tampil di akhir cerita scroll.",
        maxLength: 50,
      },
      {
        id: "anniv-closing-date",
        name: "scenes.closing.date",
        label: "Tanggal Spesial (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: 12 Mei 2026",
        helperText: "Tanggal peringatan atau hari jadi di bagian penutup.",
        maxLength: 30,
      },
      {
        id: "anniv-closing-message",
        name: "scenes.closing.message",
        label: "Pesan Penutup (Opsional)",
        type: "textarea",
        required: false,
        placeholder: "Kalimat hangat menutup perjalanan cerita kalian...",
        helperText: "Maksimal 120 karakter.",
        maxLength: 120,
      },
      {
        id: "anniv-theme-picker",
        name: "theme",
        label: "Tema & Gaya Gerak",
        type: "theme_picker",
        required: true,
        helperText:
          "Seluruh tema memakai palet resmi ber-kontras nyaman di ponsel maupun desktop.",
      },
      {
        id: "anniv-music-picker",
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
        id: "anniv-password-pair",
        name: "password",
        label: "Kata Sandi Gift (Opsional)",
        type: "password_pair",
        required: false,
        maxLength: 60,
        helperText:
          "Jika diisi (4–60 karakter), penerima harus memasukkan kata sandi untuk membuka gift.",
      },
      {
        id: "anniv-custom-slug",
        name: "customSlug",
        label: "Tautan Kustom (Opsional)",
        type: "custom_slug",
        required: false,
        placeholder: "contoh: dua-tahun-rani-dito",
        maxLength: 40,
        helperText:
          "Huruf kecil, angka, dan tanda hubung (-). Kosongkan untuk memakai tautan acak.",
      },
      {
        id: "anniv-buyer-contact",
        name: "buyerContact",
        label: "Data Kontak Pembeli",
        type: "buyer_contact",
        required: true,
        maxLength: 60,
        helperText:
          "Nomor WhatsApp dipakai untuk mengirim Kode Order dan Tautan Kelola.",
      },
      {
        id: "anniv-terms-acceptance",
        name: "acceptedTerms",
        label: "Persetujuan Syarat & Privasi",
        type: "terms_acceptance",
        required: true,
        helperText:
          "Pastikan seluruh foto dan isi cerita sudah sesuai sebelum melanjutkan ke pembayaran.",
      },
    ],
  },
];

/**
 * Mengembalikan objek awal segar untuk wizard `anniversary` berisi 3 item linimasa
 * kosong agar pembeli langsung melihat batas minimal 3 momen dan lulus validasi draf.
 */
export function createEmptyAnniversaryContent(): AnniversaryContent {
  return {
    meta: {
      templateId: "anniversary",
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
      loading: {
        text: "Membuka lembar kenangan kita...",
      },
      hook: {
        text: "",
        nickname: "",
      },
      hero: {
        title: "",
        subtitle: "",
        cta: "Telusuri Cerita",
      },
      timeline: {
        items: Array.from({ length: 3 }, () => ({
          date: "",
          title: "",
          text: "",
          photoIndex: null,
        })),
      },
      gallery: {
        enabled: true,
        captionsFromPhotos: true,
      },
      letter: {
        enabled: true,
        text: "",
      },
      interactive: {
        enabled: true,
        question: "",
        yesLabel: "Mau banget!",
        noLabel: "Nanti dulu",
        afterYes: "",
      },
      closing: {
        headline: "",
        date: "",
        message: "",
      },
    },
  };
}

/**
 * Definisi template `anniversary` bergaya scroll dengan 9 bagian berurutan tetap:
 * loading -> hook -> hero -> timeline -> gallery? -> letter? -> interactive -> preClosing -> closing.
 */
export const anniversaryTemplate: TemplateDefinition<AnniversaryContent> = {
  id: "anniversary",
  name: "Cerita Anniversary",
  description:
    "Cerita perjalanan hubungan bergaya scroll dengan linimasa momen, galeri foto, surat pribadi, dan pertanyaan interaktif.",
  schemaVersion: 1,
  maxPhotos: MAX_ANNIVERSARY_PHOTOS,
  presentation: "scroll",
  scrollComponent: AnniversaryScrollLoader,
  defaultTheme: {
    presetId: "rose",
    motion: "calm",
  },
  contentSchema: anniversaryContentSchema,
  scenes: [
    {
      id: "loading",
      label: "Memuat",
      isEnabled: () => true,
      component: ScrollScenePlaceholder,
    },
    {
      id: "hook",
      label: "Sapaan Awal",
      isEnabled: () => true,
      component: ScrollScenePlaceholder,
    },
    {
      id: "hero",
      label: "Pembuka",
      isEnabled: () => true,
      component: ScrollScenePlaceholder,
    },
    {
      id: "timeline",
      label: "Linimasa",
      isEnabled: (content) => content.scenes.timeline.items.length >= 3,
      component: ScrollScenePlaceholder,
    },
    {
      id: "gallery",
      label: "Galeri",
      isEnabled: (content) =>
        content.scenes.gallery.enabled && content.photos.length > 0,
      component: ScrollScenePlaceholder,
    },
    {
      id: "letter",
      label: "Surat",
      isEnabled: (content) =>
        content.scenes.letter.enabled &&
        content.scenes.letter.text.trim().length > 0,
      component: ScrollScenePlaceholder,
    },
    {
      id: "interactive",
      label: "Interaktif",
      isEnabled: (content) => content.scenes.interactive.enabled,
      component: ScrollScenePlaceholder,
    },
    {
      id: "preClosing",
      label: "Respons",
      isEnabled: (content) => content.scenes.interactive.enabled,
      component: ScrollScenePlaceholder,
    },
    {
      id: "closing",
      label: "Penutup",
      isEnabled: () => true,
      component: ScrollScenePlaceholder,
    },
  ],
  formSteps: ANNIVERSARY_FORM_STEPS,
  createEmptyContent: createEmptyAnniversaryContent,
  demoContent: anniversaryDemoContent,
  demoPhotoUrls: anniversaryDemoPhotoUrls,
  demoMusicTrack: anniversaryDemoMusicTrack,
};
