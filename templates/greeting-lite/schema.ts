import { z } from "zod";
import {
  MAX_CONTENT_JSON_CHARS,
  createMetaSchema,
  createPhotosSchema,
  musicSchema,
  recipientSchema,
  senderSchema,
  trimmedOptionalString,
  trimmedRequiredString,
  withJsonSizeLimit,
} from "@/templates/shared-schema";

export { MAX_CONTENT_JSON_CHARS };

export const MAX_GREETING_LITE_PHOTOS = 4;

export const GREETING_OCCASIONS = [
  "ulang_tahun",
  "anniversary",
  "terima_kasih",
  "selamat",
  "maaf",
  "semangat",
  "custom",
] as const;

export type GreetingOccasion = (typeof GREETING_OCCASIONS)[number];

export const OCCASION_DEFAULT_TITLES: Readonly<
  Record<GreetingOccasion, string>
> = {
  ulang_tahun: "Selamat Ulang Tahun!",
  anniversary: "Selamat Hari Jadi!",
  terima_kasih: "Terima Kasih Banyak",
  selamat: "Selamat & Sukses Selalu!",
  maaf: "Maaf dari Hati",
  semangat: "Tetap Semangat!",
  custom: "Ucapan Spesial Untukmu",
};

export interface GreetingOccasionMeta {
  id: GreetingOccasion;
  label: string;
  badge: string;
  defaultTitle: string;
  allowConfetti: boolean;
  tone: "celebratory" | "warm" | "sincere";
}

export const OCCASION_META: Readonly<
  Record<GreetingOccasion, GreetingOccasionMeta>
> = {
  ulang_tahun: {
    id: "ulang_tahun",
    label: "Ulang Tahun",
    badge: "Hari Spesial",
    defaultTitle: OCCASION_DEFAULT_TITLES.ulang_tahun,
    allowConfetti: true,
    tone: "celebratory",
  },
  anniversary: {
    id: "anniversary",
    label: "Anniversary",
    badge: "Hari Jadi",
    defaultTitle: OCCASION_DEFAULT_TITLES.anniversary,
    allowConfetti: true,
    tone: "celebratory",
  },
  terima_kasih: {
    id: "terima_kasih",
    label: "Terima Kasih",
    badge: "Apresiasi",
    defaultTitle: OCCASION_DEFAULT_TITLES.terima_kasih,
    allowConfetti: false,
    tone: "warm",
  },
  selamat: {
    id: "selamat",
    label: "Selamat & Sukses",
    badge: "Pencapaian",
    defaultTitle: OCCASION_DEFAULT_TITLES.selamat,
    allowConfetti: true,
    tone: "celebratory",
  },
  maaf: {
    id: "maaf",
    label: "Permintaan Maaf",
    badge: "Dari Hati",
    defaultTitle: OCCASION_DEFAULT_TITLES.maaf,
    allowConfetti: false,
    tone: "sincere",
  },
  semangat: {
    id: "semangat",
    label: "Penyemangat",
    badge: "Dukungan",
    defaultTitle: OCCASION_DEFAULT_TITLES.semangat,
    allowConfetti: true,
    tone: "warm",
  },
  custom: {
    id: "custom",
    label: "Ucapan Bebas",
    badge: "Spesial",
    defaultTitle: OCCASION_DEFAULT_TITLES.custom,
    allowConfetti: false,
    tone: "warm",
  },
};

export function getGreetingOccasionMeta(
  occasion: GreetingOccasion,
): GreetingOccasionMeta {
  return OCCASION_META[occasion];
}

const rawGreetingLiteContentSchema = z.object({
  meta: createMetaSchema("greeting-lite"),
  recipient: recipientSchema,
  sender: senderSchema,
  music: musicSchema,
  photos: createPhotosSchema(MAX_GREETING_LITE_PHOTOS),
  scenes: z
    .object(
      {
        occasion: z.enum(GREETING_OCCASIONS, {
          message: `scenes.occasion harus salah satu dari: ${GREETING_OCCASIONS.join(", ")}.`,
        }),
        cover: z.object(
          {
            title: trimmedOptionalString("Judul sampul (cover.title)", 50),
          },
          { message: "scenes.cover harus berupa objek." },
        ),
        message: z.object(
          {
            text: trimmedRequiredString("Pesan utama (message.text)", 900),
          },
          { message: "scenes.message harus berupa objek." },
        ),
        photos: z.object(
          {
            enabled: z.boolean({
              message: "scenes.photos.enabled harus berupa boolean.",
            }),
          },
          { message: "scenes.photos harus berupa objek." },
        ),
        closing: z.object(
          {
            text: trimmedOptionalString("Pesan penutup (closing.text)", 100),
            signature: trimmedOptionalString(
              "Tanda tangan penutup (closing.signature)",
              60,
            ),
          },
          { message: "scenes.closing harus berupa objek." },
        ),
      },
      { message: "Bagian scenes harus berupa objek." },
    )
    .transform((scenes) => ({
      ...scenes,
      cover: {
        title:
          scenes.cover.title.length > 0
            ? scenes.cover.title
            : OCCASION_DEFAULT_TITLES[scenes.occasion],
      },
    })),
});

export interface GreetingLiteContent {
  meta: {
    templateId: "greeting-lite";
    schemaVersion: 1;
    lang: "id";
  };
  recipient: {
    name: string;
    nickname: string;
  };
  sender: {
    name: string;
  };
  music:
    | { mode: "library"; trackId: string }
    | { mode: "embed"; embedUrl: string }
    | { mode: "none" };
  photos: Array<{ assetId: string; caption: string }>;
  scenes: {
    occasion: GreetingOccasion;
    cover: { title: string };
    message: { text: string };
    photos: { enabled: boolean };
    closing: { text: string; signature: string };
  };
}

export const greetingLiteContentSchema: z.ZodType<
  GreetingLiteContent,
  unknown
> = withJsonSizeLimit(rawGreetingLiteContentSchema);
