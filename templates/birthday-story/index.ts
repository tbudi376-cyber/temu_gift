import {
  birthdayStoryDemoContent,
  birthdayStoryDemoPhotoUrls,
} from "./demo";
import {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
} from "./schema";
import { FinaleScene } from "./scenes/FinaleScene";
import { IntroScene } from "./scenes/IntroScene";
import { LetterScene } from "./scenes/LetterScene";
import { QuizScene } from "./scenes/QuizScene";
import type {
  FormStepDefinition,
  TemplateDefinition,
} from "@/templates/types";

export {
  UnlockScene,
  type UnlockSceneProps,
  type UnlockSubmitResult,
} from "./scenes/UnlockScene";
export {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
} from "./schema";
export {
  birthdayStoryDemoContent,
  birthdayStoryDemoPhotoUrls,
} from "./demo";

const BIRTHDAY_STORY_FORM_STEPS: readonly FormStepDefinition[] = [
  {
    id: "identitas",
    title: "Identitas Penerima & Pengirim",
    description:
      "Isi nama penerima dan nama Anda sebagai pengirim agar sapaan terasa personal.",
    adminEditable: true,
    fields: [
      {
        id: "recipient-name",
        name: "recipient.name",
        label: "Nama Penerima",
        type: "text",
        required: true,
        placeholder: "Contoh: Sari",
        helperText: "Nama yang akan tampil pada pembuka dan penutup gift.",
        maxLength: 40,
      },
      {
        id: "recipient-nickname",
        name: "recipient.nickname",
        label: "Nama Panggilan (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Sar",
        helperText: "Boleh dikosongkan bila ingin memakai nama utama saja.",
        maxLength: 30,
      },
      {
        id: "sender-name",
        name: "sender.name",
        label: "Nama Pengirim",
        type: "text",
        required: true,
        placeholder: "Contoh: Bimo",
        helperText: "Nama Anda atau sebutan pengirim yang tampil untuk penerima.",
        maxLength: 40,
      },
    ],
  },
  {
    id: "pembuka-kuis",
    title: "Pembuka & Kuis Kenangan",
    description:
      "Susun baris sapaan pembuka dan tambahkan kuis ringan bila diinginkan.",
    adminEditable: true,
    fields: [
      {
        id: "intro-lines",
        name: "scenes.intro.lines",
        label: "Baris Teks Pembuka",
        type: "intro_lines",
        required: true,
        placeholder: "Tulis kalimat sapaan singkat...",
        helperText:
          "Maksimal 4 baris (hingga 60 karakter per baris). Baris kosong dapat dipakai sebagai jeda.",
        maxLength: 60,
        maxItems: 4,
      },
      {
        id: "quiz-editor",
        name: "scenes.quiz",
        label: "Kuis Kecil (Opsional)",
        type: "quiz_editor",
        required: false,
        helperText:
          "Aktifkan untuk menambahkan hingga 5 pertanyaan pilihan ganda (2–4 opsi per soal).",
        maxLength: 120,
        maxItems: 5,
      },
    ],
  },
  {
    id: "surat-penutup",
    title: "Surat & Ucapan Penutup",
    description:
      "Tuliskan surat pribadi serta judul ucapan untuk bagian akhir gift.",
    adminEditable: true,
    fields: [
      {
        id: "letter-editor",
        name: "scenes.letter",
        label: "Surat Pribadi (Opsional)",
        type: "letter_editor",
        required: false,
        helperText:
          "Maksimal 8 paragraf dengan total seluruh paragraf tidak melebihi 1.500 karakter.",
        maxLength: 400,
        maxItems: 8,
      },
      {
        id: "finale-headline",
        name: "scenes.finale.headline",
        label: "Judul Ucapan Penutup",
        type: "text",
        required: true,
        placeholder: "Selamat Ulang Tahun!",
        helperText: "Judul utama yang tampil pada bagian akhir gift.",
        maxLength: 40,
      },
      {
        id: "finale-polaroid-caption",
        name: "scenes.finale.polaroidCaption",
        label: "Keterangan Polaroid Penutup (Opsional)",
        type: "text",
        required: false,
        placeholder: "Contoh: Semoga tahun ini penuh kebahagiaan",
        helperText:
          "Catatan singkat di bawah bingkai foto polaroid pada penutup.",
        maxLength: 80,
      },
    ],
  },
  {
    id: "foto",
    title: "Galeri Foto Kenangan",
    description:
      "Unggah hingga 12 foto kenangan dan pilih satu foto utama untuk bingkai polaroid.",
    adminEditable: true,
    fields: [
      {
        id: "photo-gallery",
        name: "photos",
        label: "Foto Kenangan",
        type: "photo_gallery",
        required: false,
        helperText:
          "Format JPG, PNG, atau WebP. Setiap foto dapat diberi keterangan hingga 80 karakter.",
        maxLength: 80,
        maxItems: 12,
      },
    ],
  },
  {
    id: "gaya-musik",
    title: "Tema Visual & Musik",
    description:
      "Pilih tema warna, gaya gerak, dan musik pengiring yang paling sesuai.",
    adminEditable: true,
    fields: [
      {
        id: "theme-picker",
        name: "theme",
        label: "Tema & Gaya Gerak",
        type: "theme_picker",
        required: true,
        helperText:
          "Semua tema dirancang nyaman dibaca di ponsel maupun desktop.",
      },
      {
        id: "music-picker",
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
        id: "password-pair",
        name: "password",
        label: "Kata Sandi Gift (Opsional)",
        type: "password_pair",
        required: false,
        maxLength: 60,
        helperText:
          "Jika diisi (4–60 karakter), penerima harus memasukkan kata sandi untuk membuka gift.",
      },
      {
        id: "custom-slug",
        name: "customSlug",
        label: "Tautan Kustom (Opsional)",
        type: "custom_slug",
        required: false,
        placeholder: "contoh: selamat-ulang-tahun-sari",
        maxLength: 40,
        helperText:
          "Huruf kecil, angka, dan tanda hubung (-). Kosongkan untuk memakai tautan acak.",
      },
      {
        id: "buyer-contact",
        name: "buyerContact",
        label: "Data Kontak Pembeli",
        type: "buyer_contact",
        required: true,
        maxLength: 60,
        helperText:
          "Nomor WhatsApp dipakai untuk mengirim Kode Order dan Tautan Kelola.",
      },
      {
        id: "terms-acceptance",
        name: "acceptedTerms",
        label: "Persetujuan Syarat & Privasi",
        type: "terms_acceptance",
        required: true,
        helperText:
          "Pastikan seluruh foto dan isi pesan sudah sesuai sebelum melanjutkan ke pembayaran.",
      },
    ],
  },
];

function createEmptyBirthdayStoryContent(): BirthdayStoryContent {
  return {
    meta: {
      templateId: "birthday-story",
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
      intro: {
        lines: [""],
      },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "",
            options: ["", ""],
            correctIndex: 0,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: [""],
        signature: "",
      },
      finale: {
        headline: "Selamat Ulang Tahun!",
        polaroidPhotoIndex: 0,
        polaroidCaption: "",
      },
    },
  };
}

/**
 * Definisi template `birthday-story` dengan urutan scene tetap:
 * intro -> quiz (opsional) -> letter (opsional) -> finale.
 */
export const birthdayStoryTemplate: TemplateDefinition<BirthdayStoryContent> = {
  id: "birthday-story",
  name: "Cerita Ulang Tahun",
  description:
    "Rangkaian sapaan pembuka, kuis ringan penuh kenangan, surat pribadi, dan bingkai polaroid penutup.",
  schemaVersion: 1,
  maxPhotos: 12,
  contentSchema: birthdayStoryContentSchema,
  scenes: [
    {
      id: "intro",
      label: "Pembuka",
      isEnabled: () => true,
      component: IntroScene,
    },
    {
      id: "quiz",
      label: "Kuis Kecil",
      isEnabled: (content) =>
        content.scenes.quiz.enabled && content.scenes.quiz.questions.length > 0,
      component: QuizScene,
    },
    {
      id: "letter",
      label: "Surat",
      isEnabled: (content) =>
        content.scenes.letter.enabled &&
        content.scenes.letter.paragraphs.length > 0,
      component: LetterScene,
    },
    {
      id: "finale",
      label: "Penutup",
      isEnabled: () => true,
      component: FinaleScene,
    },
  ],
  formSteps: BIRTHDAY_STORY_FORM_STEPS,
  createEmptyContent: createEmptyBirthdayStoryContent,
  demoContent: birthdayStoryDemoContent,
  demoPhotoUrls: birthdayStoryDemoPhotoUrls,
};
