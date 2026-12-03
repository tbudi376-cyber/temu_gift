import { describe, expect, it } from "vitest";
import { validateGreetingLiteContent } from "@/apps-script/src/core/gift-validation";
import type { TemplateDefinition } from "@/templates/types";
import {
  GREETING_OCCASIONS,
  OCCASION_DEFAULT_TITLES,
  getGreetingOccasionMeta,
  greetingLiteContentSchema,
  type GreetingLiteContent,
  type GreetingOccasion,
  type GreetingOccasionMeta,
} from "@/templates/greeting-lite/schema";

const _contentSchemaCheck: TemplateDefinition<GreetingLiteContent>["contentSchema"] =
  greetingLiteContentSchema;
void _contentSchemaCheck;

function createValidPayload() {
  return {
    meta: {
      templateId: "greeting-lite" as const,
      schemaVersion: 1 as const,
      lang: "id" as const,
    },
    recipient: {
      name: "Laras",
      nickname: "Las",
    },
    sender: {
      name: "Dimas",
    },
    music: {
      mode: "none" as const,
    },
    photos: [
      { assetId: "ast_g1", caption: "Teh hangat pagi ini" },
      { assetId: "ast_g2", caption: "Buket bunga kecil" },
    ],
    scenes: {
      occasion: "terima_kasih" as GreetingOccasion,
      cover: { title: "Terima Kasih Banyak" },
      message: {
        text: "Terima kasih sudah selalu hadir dan membantu di saat paling sibuk minggu ini.",
      },
      photos: { enabled: true },
      closing: {
        text: "Semoga harimu selalu menyenangkan.",
        signature: "Salam hangat, Dimas",
      },
    },
  };
}

describe("GREETING_OCCASIONS & getGreetingOccasionMeta", () => {
  it("menyediakan 7 occasion resmi dan metadata lengkap termasuk larangan konfeti pada maaf", () => {
    expect(GREETING_OCCASIONS).toEqual([
      "ulang_tahun",
      "anniversary",
      "terima_kasih",
      "selamat",
      "maaf",
      "semangat",
      "custom",
    ]);

    for (const occasion of GREETING_OCCASIONS) {
      const meta: GreetingOccasionMeta = getGreetingOccasionMeta(occasion);
      expect(meta.id).toBe(occasion);
      expect(meta.label.trim().length).toBeGreaterThan(0);
      expect(meta.badge.trim().length).toBeGreaterThan(0);
      expect(meta.defaultTitle).toBe(OCCASION_DEFAULT_TITLES[occasion]);
    }

    const maafMeta = getGreetingOccasionMeta("maaf");
    expect(maafMeta.allowConfetti).toBe(false);
    expect(maafMeta.tone).toBe("sincere");

    for (const celebratoryOccasion of [
      "ulang_tahun",
      "anniversary",
      "selamat",
      "semangat",
    ] as const) {
      expect(getGreetingOccasionMeta(celebratoryOccasion).allowConfetti).toBe(
        true,
      );
    }
  });
});

describe("greetingLiteContentSchema — Validasi Sukses & Fallback", () => {
  it("menerima seluruh 7 occasion dan mengisi cover.title otomatis dari OCCASION_DEFAULT_TITLES saat kosong", () => {
    const base = createValidPayload();
    for (const occasion of GREETING_OCCASIONS) {
      const res = greetingLiteContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          occasion,
          cover: { title: "   " },
        },
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.scenes.occasion).toBe(occasion);
        expect(res.data.scenes.cover.title).toBe(
          OCCASION_DEFAULT_TITLES[occasion],
        );
      }
    }
  });

  it("menerima hingga 4 foto serta message.text panjang 1..900 dan closing opsional", () => {
    const base = createValidPayload();
    const res = greetingLiteContentSchema.safeParse({
      ...base,
      photos: Array.from({ length: 4 }, (_, i) => ({
        assetId: `ast_${i + 1}`,
        caption: `Foto ${i + 1}`,
      })),
      scenes: {
        ...base.scenes,
        message: { text: "m".repeat(900) },
        closing: { text: "", signature: "" },
      },
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.photos).toHaveLength(4);
      expect(res.data.scenes.message.text).toHaveLength(900);
    }
  });
});

describe("greetingLiteContentSchema — Penolakan Batas & Aturan", () => {
  it("menolak occasion asing, cover.title > 50, message.text kosong atau > 900", () => {
    const base = createValidPayload();

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: { ...base.scenes, occasion: "wisuda" },
      }).success,
    ).toBe(false);

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: { ...base.scenes, cover: { title: "t".repeat(51) } },
      }).success,
    ).toBe(false);

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: { ...base.scenes, message: { text: "   " } },
      }).success,
    ).toBe(false);

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: { ...base.scenes, message: { text: "m".repeat(901) } },
      }).success,
    ).toBe(false);
  });

  it("menolak photos 5 item, closing.text > 100, dan closing.signature > 60", () => {
    const base = createValidPayload();

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        photos: Array.from({ length: 5 }, (_, i) => ({
          assetId: `ast_${i + 1}`,
          caption: "",
        })),
      }).success,
    ).toBe(false);

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          closing: { text: "c".repeat(101), signature: "Dimas" },
        },
      }).success,
    ).toBe(false);

    expect(
      greetingLiteContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          closing: { text: "Sampai jumpa", signature: "s".repeat(61) },
        },
      }).success,
    ).toBe(false);
  });
});

describe("Paritas greetingLiteContentSchema vs validateGreetingLiteContent (Apps Script)", () => {
  it("memberikan hasil ok yang identik untuk kasus valid dan invalid utama", () => {
    const base = createValidPayload();
    const cases: unknown[] = [
      base,
      {
        ...base,
        scenes: {
          ...base.scenes,
          occasion: "maaf",
          cover: { title: "" },
        },
      },
      {
        ...base,
        photos: Array.from({ length: 4 }, (_, i) => ({
          assetId: `ast_${i + 1}`,
          caption: "",
        })),
      },
      // Invalid cases
      {
        ...base,
        meta: { ...base.meta, templateId: "anniversary" },
      },
      {
        ...base,
        scenes: { ...base.scenes, occasion: "unknown" },
      },
      {
        ...base,
        scenes: { ...base.scenes, cover: { title: "a".repeat(51) } },
      },
      {
        ...base,
        scenes: { ...base.scenes, message: { text: "" } },
      },
      {
        ...base,
        scenes: { ...base.scenes, message: { text: "a".repeat(901) } },
      },
      {
        ...base,
        photos: Array.from({ length: 5 }, (_, i) => ({
          assetId: `ast_${i + 1}`,
          caption: "",
        })),
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          closing: { text: "a".repeat(101), signature: "" },
        },
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          closing: { text: "", signature: "a".repeat(61) },
        },
      },
    ];

    for (const payload of cases) {
      const zodRes = greetingLiteContentSchema.safeParse(payload);
      const gasRes = validateGreetingLiteContent(payload);
      expect(zodRes.success).toBe(gasRes.ok);
      if (zodRes.success && gasRes.ok) {
        expect(zodRes.data.scenes.cover.title).toBe(
          gasRes.value.scenes.cover.title,
        );
      }
    }
  });
});
