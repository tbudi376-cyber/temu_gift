import { describe, expect, it } from "vitest";
import { validateAnniversaryContent } from "@/apps-script/src/core/gift-validation";
import type { TemplateDefinition } from "@/templates/types";
import {
  anniversaryContentSchema,
  type AnniversaryContent,
  type AnniversaryTimelineItem,
} from "@/templates/anniversary/schema";
import { MAX_CONTENT_JSON_CHARS } from "@/templates/shared-schema";

const _contentSchemaCheck: TemplateDefinition<AnniversaryContent>["contentSchema"] =
  anniversaryContentSchema;
void _contentSchemaCheck;

const _timelineItemCheck: AnniversaryTimelineItem = {
  date: "14 Okt 2024",
  title: "Pertemuan Pertama",
  text: "Ngobrol di kedai kopi sudut kota.",
  photoIndex: 0,
};
void _timelineItemCheck;

function createValidPayload() {
  return {
    meta: {
      templateId: "anniversary" as const,
      schemaVersion: 1 as const,
      lang: "id" as const,
    },
    recipient: {
      name: "Nadia",
      nickname: "Nad",
    },
    sender: {
      name: "Raka",
    },
    music: {
      mode: "none" as const,
    },
    photos: [
      { assetId: "ast_a1", caption: "Kopi sore pertama" },
      { assetId: "ast_a2", caption: "Hujan di halte" },
      { assetId: "ast_a3", caption: "Senja di bukit" },
    ],
    scenes: {
      loading: { text: "Membuka lembar kenangan..." },
      hook: { text: "Sebuah perjalanan kecil untuk kita", nickname: "Nad" },
      hero: {
        title: "Dua Tahun Bersama",
        subtitle: "Setiap langkah terasa lebih hangat saat dijalani berdua.",
        cta: "Mulai Membaca",
      },
      timeline: {
        items: [
          {
            date: "14 Okt 2024",
            title: "Pertemuan Pertama",
            text: "Berteduh di kedai kopi sudut jalan sambil mengobrol sampai sore.",
            photoIndex: 0,
          },
          {
            date: "02 Des 2024",
            title: "Hujan Sore",
            text: "Berbagi payung kecil saat pulang dari stasiun kota.",
            photoIndex: 1,
          },
          {
            date: "14 Okt 2025",
            title: "Satu Tahun",
            text: "Menutup hari dengan makan malam sederhana di rumah.",
            photoIndex: null,
          },
        ],
      },
      gallery: { enabled: true, captionsFromPhotos: true },
      letter: {
        enabled: true,
        text: "Terima kasih sudah menemani hari-hari biasa menjadi istimewa.",
      },
      interactive: {
        enabled: true,
        question: "Mau jalan sore bareng akhir pekan ini?",
        yesLabel: "Mau dong!",
        noLabel: "Nanti dulu",
        afterYes: "Sip, aku jemput jam empat sore ya!",
      },
      closing: {
        headline: "Untuk Tahun-Tahun Berikutnya",
        date: "14 Oktober 2026",
        message: "Semoga langkah kita selalu searah dan tenang.",
      },
    },
  };
}

describe("anniversaryContentSchema — Validasi Sukses & Normalisasi", () => {
  it("menerima payload valid dengan 3..8 timeline items, photoIndex valid maupun null, dan hingga 12 foto", () => {
    const res3 = anniversaryContentSchema.safeParse(createValidPayload());
    expect(res3.success).toBe(true);
    if (res3.success) {
      expect(res3.data.scenes.timeline.items).toHaveLength(3);
      expect(res3.data.scenes.timeline.items[0].photoIndex).toBe(0);
      expect(res3.data.scenes.timeline.items[2].photoIndex).toBeNull();
    }

    const base = createValidPayload();
    const res8 = anniversaryContentSchema.safeParse({
      ...base,
      photos: Array.from({ length: 12 }, (_, idx) => ({
        assetId: `ast_${idx + 1}`,
        caption: `Kenangan ${idx + 1}`,
      })),
      scenes: {
        ...base.scenes,
        timeline: {
          items: Array.from({ length: 8 }, (_, idx) => ({
            date: `Bulan ${idx + 1}`,
            title: `Momen ${idx + 1}`,
            text: `Cerita singkat untuk momen ke-${idx + 1}.`,
            photoIndex: idx,
          })),
        },
      },
    });
    expect(res8.success).toBe(true);
    if (res8.success) {
      expect(res8.data.photos).toHaveLength(12);
      expect(res8.data.scenes.timeline.items).toHaveLength(8);
    }
  });

  it("menormalkan music.embedUrl Spotify dan YouTube ke URL embed resmi", () => {
    const base = createValidPayload();
    const spotifyRes = anniversaryContentSchema.safeParse({
      ...base,
      music: {
        mode: "embed" as const,
        embedUrl:
          "  https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc123  ",
      },
    });
    expect(spotifyRes.success).toBe(true);
    if (spotifyRes.success) {
      expect(spotifyRes.data.music).toEqual({
        mode: "embed",
        embedUrl:
          "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT?utm_source=generator",
      });
    }

    const ytRes = anniversaryContentSchema.safeParse({
      ...base,
      music: {
        mode: "embed" as const,
        embedUrl: "https://youtu.be/dQw4w9WgXcQ?si=share",
      },
    });
    expect(ytRes.success).toBe(true);
    if (ytRes.success) {
      expect(ytRes.data.music).toEqual({
        mode: "embed",
        embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      });
    }
  });

  it("mengizinkan letter & interactive nonaktif dengan field kosong serta photos kosong jika semua photoIndex null", () => {
    const base = createValidPayload();
    const res = anniversaryContentSchema.safeParse({
      ...base,
      music: { mode: "library" as const, trackId: "tw-hangat-senja" },
      photos: [],
      scenes: {
        ...base.scenes,
        timeline: {
          items: base.scenes.timeline.items.map((item) => ({
            ...item,
            photoIndex: null,
          })),
        },
        gallery: { enabled: false, captionsFromPhotos: true },
        letter: { enabled: false, text: "" },
        interactive: {
          enabled: false,
          question: "",
          yesLabel: "",
          noLabel: "",
          afterYes: "",
        },
      },
    });
    expect(res.success).toBe(true);
  });
});

describe("anniversaryContentSchema — Penolakan Batas & Aturan", () => {
  it("menolak timeline.items kurang dari 3 (2 item) atau lebih dari 8 (9 item)", () => {
    const base = createValidPayload();

    const twoItems = anniversaryContentSchema.safeParse({
      ...base,
      scenes: {
        ...base.scenes,
        timeline: { items: base.scenes.timeline.items.slice(0, 2) },
      },
    });
    expect(twoItems.success).toBe(false);

    const nineItems = anniversaryContentSchema.safeParse({
      ...base,
      scenes: {
        ...base.scenes,
        timeline: {
          items: Array.from({ length: 9 }, (_, i) => ({
            date: "",
            title: `Momen ${i + 1}`,
            text: "Isi cerita singkat",
            photoIndex: null,
          })),
        },
      },
    });
    expect(nineItems.success).toBe(false);
  });

  it("menolak photoIndex negatif, non-integer, >= photos.length, atau non-null saat photos kosong", () => {
    const base = createValidPayload();

    const makeWithPhotoIndex = (
      photoIndex: number | null,
      photos = base.photos,
    ) => ({
      ...base,
      photos,
      scenes: {
        ...base.scenes,
        timeline: {
          items: [
            { ...base.scenes.timeline.items[0], photoIndex },
            base.scenes.timeline.items[1],
            base.scenes.timeline.items[2],
          ],
        },
      },
    });

    expect(
      anniversaryContentSchema.safeParse(makeWithPhotoIndex(-1)).success,
    ).toBe(false);
    expect(
      anniversaryContentSchema.safeParse(makeWithPhotoIndex(1.5)).success,
    ).toBe(false);
    expect(
      anniversaryContentSchema.safeParse(makeWithPhotoIndex(3)).success,
    ).toBe(false);
    expect(
      anniversaryContentSchema.safeParse(makeWithPhotoIndex(0, [])).success,
    ).toBe(false);
  });

  it("menolak letter.enabled: true jika text kosong atau > 1500 karakter", () => {
    const base = createValidPayload();

    expect(
      anniversaryContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          letter: { enabled: true, text: "   " },
        },
      }).success,
    ).toBe(false);

    expect(
      anniversaryContentSchema.safeParse({
        ...base,
        scenes: {
          ...base.scenes,
          letter: { enabled: true, text: "a".repeat(1501) },
        },
      }).success,
    ).toBe(false);
  });

  it("menolak interactive.enabled: true jika question/yesLabel/noLabel/afterYes kosong atau melebihi batas", () => {
    const base = createValidPayload();

    for (const field of [
      "question",
      "yesLabel",
      "noLabel",
      "afterYes",
    ] as const) {
      expect(
        anniversaryContentSchema.safeParse({
          ...base,
          scenes: {
            ...base.scenes,
            interactive: {
              ...base.scenes.interactive,
              [field]: "  ",
            },
          },
        }).success,
      ).toBe(false);
    }

    const overLimits: Array<
      ["question" | "yesLabel" | "noLabel" | "afterYes", number]
    > = [
      ["question", 101],
      ["yesLabel", 25],
      ["noLabel", 25],
      ["afterYes", 121],
    ];
    for (const [field, maxPlusOne] of overLimits) {
      expect(
        anniversaryContentSchema.safeParse({
          ...base,
          scenes: {
            ...base.scenes,
            interactive: {
              ...base.scenes.interactive,
              [field]: "x".repeat(maxPlusOne),
            },
          },
        }).success,
      ).toBe(false);
    }
  });

  it("menolak photos 13 item dan payload JSON melebihi 50.000 karakter", () => {
    const base = createValidPayload();

    expect(
      anniversaryContentSchema.safeParse({
        ...base,
        photos: Array.from({ length: 13 }, (_, idx) => ({
          assetId: `ast_${idx + 1}`,
          caption: "",
        })),
      }).success,
    ).toBe(false);

    expect(MAX_CONTENT_JSON_CHARS).toBe(50_000);
    expect(
      anniversaryContentSchema.safeParse({
        ...base,
        recipient: {
          name: `${" ".repeat(50_000)}Nadia`,
          nickname: "",
        },
      }).success,
    ).toBe(false);
  });
});

describe("Paritas anniversaryContentSchema vs validateAnniversaryContent (Apps Script)", () => {
  it("memberikan hasil ok yang identik untuk kasus valid dan invalid utama", () => {
    const base = createValidPayload();
    const cases: unknown[] = [
      base,
      {
        ...base,
        music: {
          mode: "embed",
          embedUrl: "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        },
      },
      {
        ...base,
        photos: [],
        scenes: {
          ...base.scenes,
          timeline: {
            items: base.scenes.timeline.items.map((item) => ({
              ...item,
              photoIndex: null,
            })),
          },
          letter: { enabled: false, text: "" },
          interactive: {
            enabled: false,
            question: "",
            yesLabel: "",
            noLabel: "",
            afterYes: "",
          },
        },
      },
      // Invalid cases
      {
        ...base,
        meta: { ...base.meta, templateId: "birthday-story" },
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          timeline: { items: base.scenes.timeline.items.slice(0, 2) },
        },
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          timeline: {
            items: [
              { ...base.scenes.timeline.items[0], photoIndex: 3 },
              base.scenes.timeline.items[1],
              base.scenes.timeline.items[2],
            ],
          },
        },
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          letter: { enabled: true, text: "" },
        },
      },
      {
        ...base,
        scenes: {
          ...base.scenes,
          interactive: { ...base.scenes.interactive, yesLabel: "" },
        },
      },
      {
        ...base,
        photos: Array.from({ length: 13 }, (_, i) => ({
          assetId: `ast_${i}`,
          caption: "",
        })),
      },
      {
        ...base,
        music: { mode: "embed", embedUrl: "https://evil.com/track/123" },
      },
    ];

    for (const payload of cases) {
      const zodRes = anniversaryContentSchema.safeParse(payload);
      const gasRes = validateAnniversaryContent(payload);
      expect(zodRes.success).toBe(gasRes.ok);
    }
  });
});
