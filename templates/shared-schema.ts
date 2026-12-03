import { z } from "zod";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";

export const MAX_CONTENT_JSON_CHARS = 50_000;
export const MAX_LETTER_TOTAL_CHARS = 1500;

export const trimmedRequiredString = (label: string, max: number) =>
  z
    .string({ message: `${label} harus berupa teks.` })
    .trim()
    .min(1, { message: `${label} tidak boleh kosong.` })
    .max(max, { message: `${label} maksimal ${max} karakter.` });

export const trimmedAllowEmptyString = (label: string, max: number) =>
  z
    .string({ message: `${label} harus berupa teks.` })
    .trim()
    .max(max, { message: `${label} maksimal ${max} karakter.` });

export const trimmedOptionalString = (label: string, max: number) =>
  trimmedAllowEmptyString(label, max).default("");

export function createMetaSchema<T extends string>(templateId: T) {
  return z.object(
    {
      templateId: z.literal(templateId, {
        message: `meta.templateId harus bernilai "${templateId}".`,
      }),
      schemaVersion: z.literal(1, {
        message: "meta.schemaVersion harus bernilai 1.",
      }),
      lang: z.literal("id", {
        message: 'meta.lang harus bernilai "id".',
      }),
    },
    { message: "Bagian meta harus berupa objek." },
  );
}

export const recipientSchema = z.object(
  {
    name: trimmedRequiredString("Nama penerima (recipient.name)", 40),
    nickname: trimmedOptionalString(
      "Nama panggilan penerima (recipient.nickname)",
      30,
    ),
  },
  { message: "Bagian recipient harus berupa objek." },
);

export const senderSchema = z.object(
  {
    name: trimmedRequiredString("Nama pengirim (sender.name)", 40),
  },
  { message: "Bagian sender harus berupa objek." },
);

export const musicSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("library"),
    trackId: trimmedRequiredString("ID lagu library (music.trackId)", 60),
  }),
  z.object({
    mode: z.literal("embed"),
    embedUrl: z
      .string({ message: "URL embed musik harus berupa teks." })
      .transform((val, ctx) => {
        if (val.trim().length === 0) {
          ctx.addIssue({
            code: "custom",
            message: "URL embed musik tidak boleh kosong.",
          });
          return z.NEVER;
        }
        const result = validateAndNormalizeEmbedUrl(val);
        if (!result.ok) {
          ctx.addIssue({
            code: "custom",
            message: result.error,
          });
          return z.NEVER;
        }
        return result.embedUrl;
      }),
  }),
  z.object({
    mode: z.literal("none"),
  }),
]);

export const photoSchema = z.object(
  {
    assetId: trimmedRequiredString("assetId foto", 80),
    caption: trimmedOptionalString("Keterangan foto", 80),
  },
  { message: "Item foto harus berupa objek." },
);

export function createPhotosSchema(maxPhotos: number) {
  return z
    .array(photoSchema, {
      message: "Bagian photos harus berupa daftar (array).",
    })
    .max(maxPhotos, {
      message: `Jumlah foto maksimal ${maxPhotos} item.`,
    });
}

export function withJsonSizeLimit<Output>(
  rawSchema: z.ZodType<Output, unknown>,
): z.ZodType<Output, unknown> {
  return z
    .unknown()
    .superRefine((raw, ctx) => {
      try {
        const serialized = JSON.stringify(raw);
        if (
          serialized === undefined ||
          serialized.length > MAX_CONTENT_JSON_CHARS
        ) {
          ctx.addIssue({
            code: "custom",
            message:
              "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
          });
        }
      } catch {
        ctx.addIssue({
          code: "custom",
          message:
            "Konten gift tidak dapat diserialisasi menjadi JSON yang valid.",
        });
      }
    })
    .pipe(
      rawSchema.superRefine((data, ctx) => {
        try {
          if (JSON.stringify(data).length > MAX_CONTENT_JSON_CHARS) {
            ctx.addIssue({
              code: "custom",
              message:
                "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
            });
          }
        } catch {
          ctx.addIssue({
            code: "custom",
            message:
              "Konten gift tidak dapat diserialisasi menjadi JSON yang valid.",
          });
        }
      }),
    );
}
