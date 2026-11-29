import { describe, expect, it } from "vitest";
import type { TemplateDefinition } from "@/templates/types";
import {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
  MAX_CONTENT_JSON_CHARS,
} from "@/templates/birthday-story/schema";
import {
  birthdayStoryDemoContent,
  birthdayStoryDemoPhotoUrls,
} from "@/templates/birthday-story/demo";

const _contentSchemaCheck: TemplateDefinition<BirthdayStoryContent>["contentSchema"] =
  birthdayStoryContentSchema;
void _contentSchemaCheck;

function createValidPayload() {
  return {
    meta: {
      templateId: "birthday-story" as const,
      schemaVersion: 1 as const,
      lang: "id" as const,
    },
    recipient: {
      name: "Sari",
      nickname: "Sar",
    },
    sender: {
      name: "Bimo",
    },
    music: {
      mode: "none" as const,
    },
    photos: [
      { assetId: "photo-1", caption: "Foto pertama" },
      { assetId: "photo-2", caption: "Foto kedua" },
    ],
    scenes: {
      intro: {
        lines: ["Halo Sari,", "", "Ada sesuatu buat kamu."],
      },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "Minuman favorit saat piknik?",
            options: ["Teh melati", "Es jeruk", "Kopi susu"],
            correctIndex: 1,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: ["Selamat ulang tahun, semoga selalu sehat dan bahagia."],
        signature: "Dari Bimo",
      },
      finale: {
        headline: "Selamat Ulang Tahun!",
        polaroidPhotoIndex: 0,
        polaroidCaption: "Kenangan sore itu",
      },
    },
  };
}

describe("birthdayStoryContentSchema — Validasi Sukses & Normalisasi", () => {
  it("menerima payload valid termasuk baris jeda kosong pada intro.lines", () => {
    const result = birthdayStoryContentSchema.safeParse(createValidPayload());
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.scenes.intro.lines).toEqual([
        "Halo Sari,",
        "",
        "Ada sesuatu buat kamu.",
      ]);
    }
  });

  it("menormalkan music.embedUrl Spotify dan YouTube ke URL embed resmi", () => {
    const spotifyPayload = {
      ...createValidPayload(),
      music: {
        mode: "embed" as const,
        embedUrl:
          "  https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc123  ",
      },
    };
    const spotifyRes = birthdayStoryContentSchema.safeParse(spotifyPayload);
    expect(spotifyRes.success).toBe(true);
    if (spotifyRes.success) {
      expect(spotifyRes.data.music).toEqual({
        mode: "embed",
        embedUrl:
          "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT?utm_source=generator",
      });
    }

    const ytPayload = {
      ...createValidPayload(),
      music: {
        mode: "embed" as const,
        embedUrl: "https://youtu.be/dQw4w9WgXcQ?si=share",
      },
    };
    const ytRes = birthdayStoryContentSchema.safeParse(ytPayload);
    expect(ytRes.success).toBe(true);
    if (ytRes.success) {
      expect(ytRes.data.music).toEqual({
        mode: "embed",
        embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      });
    }
  });

  it("menerima mode musik library dan mengizinkan quiz/letter nonaktif dengan array kosong", () => {
    const base = createValidPayload();
    const payload = {
      ...base,
      music: { mode: "library" as const, trackId: "warm-acoustic" },
      photos: [],
      scenes: {
        ...base.scenes,
        quiz: { enabled: false, questions: [] },
        letter: { enabled: false, paragraphs: [], signature: "" },
        finale: {
          headline: "Selamat Ulang Tahun!",
          polaroidPhotoIndex: 0,
          polaroidCaption: "",
        },
      },
    };

    const result = birthdayStoryContentSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it("memvalidasi birthdayStoryDemoContent dengan sukses dan cocok dengan demoPhotoUrls", () => {
    const result = birthdayStoryContentSchema.safeParse(
      birthdayStoryDemoContent,
    );
    expect(result.success).toBe(true);
    expect(birthdayStoryDemoContent.recipient.name).toBe("Sari");
    expect(birthdayStoryDemoContent.sender.name).toBe("Bimo");
    expect(birthdayStoryDemoContent.photos.length).toBe(3);

    for (const photo of birthdayStoryDemoContent.photos) {
      expect(birthdayStoryDemoPhotoUrls[photo.assetId]).toMatch(
        /^\/demo\/birthday-[a-z-]+\.svg$/,
      );
    }
  });
});

describe("birthdayStoryContentSchema — Penolakan Batas & Aturan", () => {
  it("menolak meta.templateId, schemaVersion, atau lang yang salah", () => {
    const base = createValidPayload();
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        meta: { ...base.meta, templateId: "anniversary" },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        meta: { ...base.meta, schemaVersion: 2 },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        meta: { ...base.meta, lang: "en" },
      }).success,
    ).toBe(false);
  });

  it("menolak recipient.name dan sender.name yang kosong atau > 40 karakter serta nickname > 30", () => {
    const base = createValidPayload();
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        recipient: { name: "   ", nickname: "" },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        recipient: { name: "A".repeat(41), nickname: "" },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        recipient: { name: "Sari", nickname: "B".repeat(31) },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        sender: { name: "" },
      }).success,
    ).toBe(false);
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        sender: { name: "C".repeat(41) },
      }).success,
    ).toBe(false);
  });

  it("menolak photos > 12 item atau caption > 80 karakter", () => {
    const base = createValidPayload();
    const tooManyPhotos = Array.from({ length: 13 }, (_, idx) => ({
      assetId: `photo-${idx + 1}`,
      caption: "Kenangan",
    }));
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        photos: tooManyPhotos,
      }).success,
    ).toBe(false);

    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        photos: [{ assetId: "photo-1", caption: "X".repeat(81) }],
      }).success,
    ).toBe(false);
  });

  it("menolak intro.lines jika 0 baris, > 4 baris, baris > 60 karakter, atau seluruhnya kosong", () => {
    const base = createValidPayload();
    for (const lines of [
      [],
      ["1", "2", "3", "4", "5"],
      ["A".repeat(61)],
      ["", "   "],
    ]) {
      expect(
        birthdayStoryContentSchema.safeParse({
          ...base,
          scenes: {
            ...base.scenes,
            intro: { lines },
          },
        }).success,
      ).toBe(false);
    }
  });

  it("menolak batasan quiz (aktif tanpa pertanyaan, > 5, opsi < 2 / > 4, correctIndex di luar rentang)", () => {
    const base = createValidPayload();
    const invalidQuizzes = [
      { enabled: true, questions: [] },
      {
        enabled: true,
        questions: Array.from({ length: 6 }, (_, i) => ({
          q: `Pertanyaan ${i + 1}`,
          options: ["Ya", "Tidak"],
          correctIndex: 0,
        })),
      },
      {
        enabled: true,
        questions: [{ q: "Satu opsi?", options: ["Satu"], correctIndex: 0 }],
      },
      {
        enabled: true,
        questions: [
          {
            q: "Lima opsi?",
            options: ["A", "B", "C", "D", "E"],
            correctIndex: 0,
          },
        ],
      },
      {
        enabled: true,
        questions: [
          {
            q: "Indeks lewat batas?",
            options: ["A", "B"],
            correctIndex: 2,
          },
        ],
      },
      {
        enabled: true,
        questions: [
          {
            q: "Indeks negatif?",
            options: ["A", "B"],
            correctIndex: -1,
          },
        ],
      },
    ];

    for (const quiz of invalidQuizzes) {
      expect(
        birthdayStoryContentSchema.safeParse({
          ...base,
          scenes: { ...base.scenes, quiz },
        }).success,
      ).toBe(false);
    }
  });

  it("menolak batasan letter (aktif tanpa paragraf, > 8, paragraf > 400, total > 1500)", () => {
    const base = createValidPayload();
    const invalidLetters = [
      { enabled: true, paragraphs: [], signature: "Bimo" },
      {
        enabled: true,
        paragraphs: Array.from({ length: 9 }, (_, i) => `Paragraf ${i + 1}`),
        signature: "Bimo",
      },
      {
        enabled: true,
        paragraphs: ["P".repeat(401)],
        signature: "Bimo",
      },
      {
        enabled: true,
        paragraphs: [
          "A".repeat(380),
          "B".repeat(380),
          "C".repeat(380),
          "D".repeat(380),
        ],
        signature: "Bimo",
      },
    ];

    for (const letter of invalidLetters) {
      expect(
        birthdayStoryContentSchema.safeParse({
          ...base,
          scenes: { ...base.scenes, letter },
        }).success,
      ).toBe(false);
    }
  });

  it("menolak finale.headline > 40 dan polaroidPhotoIndex di luar indeks photos", () => {
    const base = createValidPayload();
    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          finale: {
            ...base.scenes.finale,
            headline: "H".repeat(41),
          },
        },
      }).success,
    ).toBe(false);

    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          finale: {
            ...base.scenes.finale,
            polaroidPhotoIndex: 2,
          },
        },
      }).success,
    ).toBe(false);

    expect(
      birthdayStoryContentSchema.safeParse({
        ...base,
        photos: [],
        scenes: {
          ...base.scenes,
          finale: {
            ...base.scenes.finale,
            polaroidPhotoIndex: 1,
          },
        },
      }).success,
    ).toBe(false);
  });

  it("menolak music.embedUrl dengan host tak dikenal atau skema tidak aman", () => {
    const base = createValidPayload();
    const badUrls = [
      "https://evil.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
      "javascript:alert(1)",
      "",
    ];

    for (const embedUrl of badUrls) {
      expect(
        birthdayStoryContentSchema.safeParse({
          ...base,
          music: { mode: "embed", embedUrl },
        }).success,
      ).toBe(false);
    }
  });

  it("mengekspor MAX_CONTENT_JSON_CHARS = 50_000 dan menolak payload JSON melebihi batas", () => {
    expect(MAX_CONTENT_JSON_CHARS).toBe(50_000);
    const oversizedPayload = {
      ...createValidPayload(),
      recipient: {
        name: `${" ".repeat(50_000)}Sari`,
        nickname: "",
      },
    };
    expect(
      birthdayStoryContentSchema.safeParse(oversizedPayload).success,
    ).toBe(false);
  });
});
