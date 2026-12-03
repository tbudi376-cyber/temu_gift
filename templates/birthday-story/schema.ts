import { z } from "zod";
import {
  MAX_CONTENT_JSON_CHARS,
  MAX_LETTER_TOTAL_CHARS,
  createMetaSchema,
  createPhotosSchema,
  musicSchema,
  recipientSchema,
  senderSchema,
  trimmedAllowEmptyString,
  trimmedOptionalString,
  trimmedRequiredString,
  withJsonSizeLimit,
} from "@/templates/shared-schema";

export { MAX_CONTENT_JSON_CHARS };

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
    meta: createMetaSchema("birthday-story"),
    recipient: recipientSchema,
    sender: senderSchema,
    music: musicSchema,
    photos: createPhotosSchema(12),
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
              if (totalChars > MAX_LETTER_TOTAL_CHARS) {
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
  });

export const birthdayStoryContentSchema = withJsonSizeLimit(
  rawBirthdayStoryContentSchema,
);

export type BirthdayStoryContent = z.infer<typeof birthdayStoryContentSchema>;
