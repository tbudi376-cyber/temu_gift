import { z } from "zod";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";

export const MAX_CONTENT_JSON_CHARS = 50_000;

const trimmedRequiredString = (label: string, max: number) =>
  z
    .string({ message: `${label} harus berupa teks.` })
    .trim()
    .min(1, { message: `${label} tidak boleh kosong.` })
    .max(max, { message: `${label} maksimal ${max} karakter.` });

const trimmedAllowEmptyString = (label: string, max: number) =>
  z
    .string({ message: `${label} harus berupa teks.` })
    .trim()
    .max(max, { message: `${label} maksimal ${max} karakter.` });

const trimmedOptionalString = (label: string, max: number) =>
  trimmedAllowEmptyString(label, max).default("");

const musicSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("library"),
    trackId: trimmedRequiredString("ID lagu library (music.trackId)", 60),
  }),
  z.object({
    mode: z.literal("embed"),
    embedUrl: z
      .string({ message: "URL embed musik harus berupa teks." })
      .transform((val, ctx) => {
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

const photoSchema = z.object({
  assetId: trimmedRequiredString("assetId foto", 80),
  caption: trimmedOptionalString("Keterangan foto", 80),
});

const quizQuestionSchema = z
  .object({
    q: trimmedRequiredString("Pertanyaan kuis", 120),
    options: z
      .array(trimmedRequiredString("Opsi kuis", 60))
      .min(2, { message: "Pertanyaan kuis minimal memiliki 2 opsi." })
      .max(4, { message: "Pertanyaan kuis maksimal memiliki 4 opsi." }),
    correctIndex: z
      .number({ message: "correctIndex harus berupa angka." })
      .int({ message: "correctIndex harus berupa bilangan bulat." })
      .min(0, { message: "correctIndex minimal 0." }),
  })
  .superRefine((question, ctx) => {
    if (question.correctIndex >= question.options.length) {
      ctx.addIssue({
        code: "custom",
        path: ["correctIndex"],
        message:
          "correctIndex berada di luar rentang indeks opsi yang tersedia.",
      });
    }
  });

const rawBirthdayStoryContentSchema = z
  .object({
    meta: z.object({
      templateId: z.literal("birthday-story", {
        message: 'meta.templateId harus bernilai "birthday-story".',
      }),
      schemaVersion: z.literal(1, {
        message: "meta.schemaVersion harus bernilai 1.",
      }),
      lang: z.literal("id", {
        message: 'meta.lang harus bernilai "id".',
      }),
    }),
    recipient: z.object({
      name: trimmedRequiredString("Nama penerima (recipient.name)", 40),
      nickname: trimmedOptionalString(
        "Nama panggilan penerima (recipient.nickname)",
        30,
      ),
    }),
    sender: z.object({
      name: trimmedRequiredString("Nama pengirim (sender.name)", 40),
    }),
    music: musicSchema,
    photos: z
      .array(photoSchema)
      .max(12, { message: "Jumlah foto maksimal 12 item." }),
    scenes: z.object({
      intro: z.object({
        lines: z
          .array(trimmedAllowEmptyString("Baris intro", 60))
          .min(1, { message: "scenes.intro.lines minimal 1 baris." })
          .max(4, { message: "scenes.intro.lines maksimal 4 baris." })
          .refine((lines) => lines.some((line) => line.length > 0), {
            message:
              "scenes.intro.lines harus memiliki minimal satu baris yang tidak kosong.",
          }),
      }),
      quiz: z
        .object({
          enabled: z.boolean({
            message: "scenes.quiz.enabled harus berupa boolean.",
          }),
          questions: z
            .array(quizQuestionSchema)
            .max(5, { message: "Jumlah pertanyaan kuis maksimal 5." }),
        })
        .superRefine((quiz, ctx) => {
          if (quiz.enabled && quiz.questions.length < 1) {
            ctx.addIssue({
              code: "custom",
              path: ["questions"],
              message: "Kuis yang aktif harus memiliki minimal 1 pertanyaan.",
            });
          }
        }),
      letter: z
        .object({
          enabled: z.boolean({
            message: "scenes.letter.enabled harus berupa boolean.",
          }),
          paragraphs: z
            .array(trimmedRequiredString("Paragraf surat", 400))
            .max(8, { message: "Jumlah paragraf surat maksimal 8." })
            .superRefine((paragraphs, ctx) => {
              const totalChars = paragraphs.reduce(
                (sum, paragraph) => sum + paragraph.length,
                0,
              );
              if (totalChars > 1500) {
                ctx.addIssue({
                  code: "custom",
                  message:
                    "Total karakter seluruh paragraf surat maksimal 1500 karakter.",
                });
              }
            }),
          signature: trimmedOptionalString("Tanda tangan surat", 60),
        })
        .superRefine((letter, ctx) => {
          if (letter.enabled && letter.paragraphs.length < 1) {
            ctx.addIssue({
              code: "custom",
              path: ["paragraphs"],
              message: "Surat yang aktif harus memiliki minimal 1 paragraf.",
            });
          }
        }),
      finale: z.object({
        headline: trimmedRequiredString(
          "Judul penutup (finale.headline)",
          40,
        ),
        polaroidPhotoIndex: z
          .number({ message: "polaroidPhotoIndex harus berupa angka." })
          .int({ message: "polaroidPhotoIndex harus berupa bilangan bulat." })
          .min(0, { message: "polaroidPhotoIndex minimal 0." }),
        polaroidCaption: trimmedOptionalString(
          "Keterangan polaroid (finale.polaroidCaption)",
          80,
        ),
      }),
    }),
  })
  .superRefine((data, ctx) => {
    const photoCount = data.photos.length;
    const photoIdx = data.scenes.finale.polaroidPhotoIndex;
    if (photoCount === 0 && photoIdx !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes", "finale", "polaroidPhotoIndex"],
        message:
          "finale.polaroidPhotoIndex harus bernilai 0 saat daftar foto kosong.",
      });
    } else if (photoCount > 0 && photoIdx >= photoCount) {
      ctx.addIssue({
        code: "custom",
        path: ["scenes", "finale", "polaroidPhotoIndex"],
        message:
          "finale.polaroidPhotoIndex berada di luar jumlah foto yang tersedia.",
      });
    }

    if (JSON.stringify(data).length > MAX_CONTENT_JSON_CHARS) {
      ctx.addIssue({
        code: "custom",
        message:
          "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
      });
    }
  });

export const birthdayStoryContentSchema = z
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
  .pipe(rawBirthdayStoryContentSchema);

export type BirthdayStoryContent = z.infer<typeof birthdayStoryContentSchema>;
