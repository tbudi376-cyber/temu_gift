import { z } from "zod";
import {
  MAX_CONTENT_JSON_CHARS,
  MAX_LETTER_TOTAL_CHARS,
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

export const MAX_ANNIVERSARY_PHOTOS = 12;
export const MIN_ANNIVERSARY_TIMELINE_ITEMS = 3;
export const MAX_ANNIVERSARY_TIMELINE_ITEMS = 8;

const timelineItemSchema = z.object(
  {
    date: trimmedOptionalString("Tanggal momen linimasa", 30),
    title: trimmedRequiredString("Judul momen linimasa", 50),
    text: trimmedRequiredString("Teks momen linimasa", 260),
    photoIndex: z
      .number({
        message: "photoIndex harus bernilai null atau bilangan bulat >= 0.",
      })
      .int({
        message: "photoIndex harus bernilai null atau bilangan bulat >= 0.",
      })
      .min(0, {
        message: "photoIndex harus bernilai null atau bilangan bulat >= 0.",
      })
      .nullable(),
  },
  { message: "Item linimasa harus berupa objek." },
);

export type AnniversaryTimelineItem = z.infer<typeof timelineItemSchema>;

const rawAnniversaryContentSchema = z
  .object({
    meta: createMetaSchema("anniversary"),
    recipient: recipientSchema,
    sender: senderSchema,
    music: musicSchema,
    photos: createPhotosSchema(MAX_ANNIVERSARY_PHOTOS),
    scenes: z.object(
      {
        loading: z.object(
          {
            text: trimmedRequiredString("Teks layar muat (loading.text)", 60),
          },
          { message: "scenes.loading harus berupa objek." },
        ),
        hook: z.object(
          {
            text: trimmedRequiredString("Kalimat pembuka (hook.text)", 80),
            nickname: trimmedOptionalString(
              "Panggilan pada hook (hook.nickname)",
              30,
            ),
          },
          { message: "scenes.hook harus berupa objek." },
        ),
        hero: z.object(
          {
            title: trimmedRequiredString("Judul hero (hero.title)", 60),
            subtitle: trimmedOptionalString(
              "Subjudul hero (hero.subtitle)",
              140,
            ),
            cta: trimmedRequiredString("Teks tombol mulai (hero.cta)", 24),
          },
          { message: "scenes.hero harus berupa objek." },
        ),
        timeline: z.object(
          {
            items: z
              .array(timelineItemSchema, {
                message: "scenes.timeline.items harus berupa daftar (array).",
              })
              .min(MIN_ANNIVERSARY_TIMELINE_ITEMS, {
                message: `scenes.timeline.items harus berisi ${MIN_ANNIVERSARY_TIMELINE_ITEMS} sampai ${MAX_ANNIVERSARY_TIMELINE_ITEMS} momen.`,
              })
              .max(MAX_ANNIVERSARY_TIMELINE_ITEMS, {
                message: `scenes.timeline.items harus berisi ${MIN_ANNIVERSARY_TIMELINE_ITEMS} sampai ${MAX_ANNIVERSARY_TIMELINE_ITEMS} momen.`,
              }),
          },
          { message: "scenes.timeline harus berupa objek." },
        ),
        gallery: z.object(
          {
            enabled: z.boolean({
              message: "scenes.gallery.enabled harus berupa boolean.",
            }),
            captionsFromPhotos: z
              .boolean({
                message:
                  "scenes.gallery.captionsFromPhotos harus berupa boolean.",
              })
              .default(true),
          },
          { message: "scenes.gallery harus berupa objek." },
        ),
        letter: z
          .object(
            {
              enabled: z.boolean({
                message: "scenes.letter.enabled harus berupa boolean.",
              }),
              text: trimmedOptionalString(
                "Isi surat (letter.text)",
                MAX_LETTER_TOTAL_CHARS,
              ),
            },
            { message: "scenes.letter harus berupa objek." },
          )
          .superRefine((letter, ctx) => {
            if (letter.enabled && letter.text.length < 1) {
              ctx.addIssue({
                code: "custom",
                path: ["text"],
                message: "Isi surat (letter.text) tidak boleh kosong.",
              });
            }
          }),
        interactive: z
          .object(
            {
              enabled: z.boolean({
                message: "scenes.interactive.enabled harus berupa boolean.",
              }),
              question: trimmedOptionalString(
                "Pertanyaan interaktif (interactive.question)",
                100,
              ),
              yesLabel: trimmedOptionalString(
                "Label tombol ya (interactive.yesLabel)",
                24,
              ),
              noLabel: trimmedOptionalString(
                "Label tombol tidak (interactive.noLabel)",
                24,
              ),
              afterYes: trimmedOptionalString(
                "Pesan setelah ya (interactive.afterYes)",
                120,
              ),
            },
            { message: "scenes.interactive harus berupa objek." },
          )
          .superRefine((interactive, ctx) => {
            if (!interactive.enabled) {
              return;
            }
            const requiredFields: Array<{
              key: "question" | "yesLabel" | "noLabel" | "afterYes";
              label: string;
            }> = [
              {
                key: "question",
                label: "Pertanyaan interaktif (interactive.question)",
              },
              {
                key: "yesLabel",
                label: "Label tombol ya (interactive.yesLabel)",
              },
              {
                key: "noLabel",
                label: "Label tombol tidak (interactive.noLabel)",
              },
              {
                key: "afterYes",
                label: "Pesan setelah ya (interactive.afterYes)",
              },
            ];
            for (const { key, label } of requiredFields) {
              if (interactive[key].length < 1) {
                ctx.addIssue({
                  code: "custom",
                  path: [key],
                  message: `${label} tidak boleh kosong.`,
                });
              }
            }
          }),
        closing: z.object(
          {
            headline: trimmedRequiredString(
              "Judul penutup (closing.headline)",
              50,
            ),
            date: trimmedOptionalString("Tanggal penutup (closing.date)", 30),
            message: trimmedOptionalString(
              "Pesan penutup (closing.message)",
              120,
            ),
          },
          { message: "scenes.closing harus berupa objek." },
        ),
      },
      { message: "Bagian scenes harus berupa objek." },
    ),
  })
  .superRefine((data, ctx) => {
    const photoCount = data.photos.length;
    data.scenes.timeline.items.forEach((item, index) => {
      if (item.photoIndex === null) {
        return;
      }
      const label = `Momen linimasa ke-${index + 1}`;
      if (photoCount === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", "timeline", "items", index, "photoIndex"],
          message: `photoIndex pada ${label} harus null saat daftar foto kosong.`,
        });
      } else if (item.photoIndex >= photoCount) {
        ctx.addIssue({
          code: "custom",
          path: ["scenes", "timeline", "items", index, "photoIndex"],
          message: `photoIndex pada ${label} berada di luar jumlah foto yang tersedia.`,
        });
      }
    });
  });

export interface AnniversaryContent {
  meta: {
    templateId: "anniversary";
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
    loading: { text: string };
    hook: { text: string; nickname: string };
    hero: { title: string; subtitle: string; cta: string };
    timeline: { items: AnniversaryTimelineItem[] };
    gallery: { enabled: boolean; captionsFromPhotos: boolean };
    letter: { enabled: boolean; text: string };
    interactive: {
      enabled: boolean;
      question: string;
      yesLabel: string;
      noLabel: string;
      afterYes: string;
    };
    closing: { headline: string; date: string; message: string };
  };
}

export const anniversaryContentSchema: z.ZodType<AnniversaryContent, unknown> =
  withJsonSizeLimit(rawAnniversaryContentSchema);
