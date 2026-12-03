import { describe, expect, it } from "vitest";
import { MAX_CONTENT_JSON_CHARS } from "../src/core/gift-validation";
import {
  createDefaultAnniversaryDraftContent,
  createDefaultBirthdayStoryDraftContent,
  createDefaultDraftContent,
  createDefaultGreetingLiteDraftContent,
  hasFormulaTriggerPrefix,
  isOrderableTemplateId,
  normalizeWhatsappNumber,
  ORDERABLE_TEMPLATE_IDS,
  validateAnniversaryDraftContent,
  validateBirthdayStoryDraftContent,
  validateBuyerName,
  validateBuyerWhatsapp,
  validateDraftContent,
  validateGreetingLiteDraftContent,
  validateOrderPasswordInput,
} from "../src/core/order-validation";

describe("ORDERABLE_TEMPLATE_IDS & isOrderableTemplateId", () => {
  it("mengizinkan birthday-story, anniversary, dan greeting-lite", () => {
    expect(ORDERABLE_TEMPLATE_IDS).toEqual([
      "birthday-story",
      "anniversary",
      "greeting-lite",
    ]);
    expect(isOrderableTemplateId("birthday-story")).toBe(true);
    expect(isOrderableTemplateId("anniversary")).toBe(true);
    expect(isOrderableTemplateId("greeting-lite")).toBe(true);
  });

  it("menolak rute non-template dan templateId yang tidak dikenal", () => {
    const rejectedValues: unknown[] = [
      "sukses",
      "unknown",
      "",
      "BIRTHDAY-STORY",
      "birthday-story ",
      null,
      undefined,
      123,
    ];
    for (const val of rejectedValues) {
      expect(isOrderableTemplateId(val)).toBe(false);
    }
  });
});

describe("normalizeWhatsappNumber", () => {
  it("menormalkan awalan 0, +62, dan 62 dengan pemisah umum menjadi format 62...", () => {
    expect(normalizeWhatsappNumber("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("6281234567890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("  0812.3456.789  ")).toBe("628123456789");
    expect(normalizeWhatsappNumber("(+62) 812-345-6789")).toBe("628123456789");
    expect(normalizeWhatsappNumber("0812345678")).toBe("62812345678"); // 11 digit setelah 62
    expect(normalizeWhatsappNumber("081234567")).toBe("6281234567"); // 10 digit batas bawah
    expect(normalizeWhatsappNumber("08123456789012")).toBe("628123456789012"); // 15 digit batas atas
  });

  it("menolak nomor mengandung huruf, simbol aneh, kode negara lain, atau panjang di luar 10..15 digit", () => {
    const invalidInputs = [
      "",
      "   ",
      "0812abc3456",
      "+62812xyz7890",
      "08123456", // 9 digit setelah normalisasi (< 10)
      "081234567890123", // 16 digit setelah normalisasi (> 15)
      "+14155552671", // bukan +62
      "+08123456789", // + tidak boleh diikuti 0
      "1234567890", // tidak diawali 0 / 62
      "008123456789", // digit setelah 62 adalah 0
      "0812@345678",
    ];
    for (const raw of invalidInputs) {
      expect(normalizeWhatsappNumber(raw)).toBe("");
    }
  });
});

describe("validateBuyerName", () => {
  it("mengizinkan nilai kosong saat opsional dan memangkas spasi", () => {
    expect(validateBuyerName(undefined, false)).toEqual({ ok: true, value: "" });
    expect(validateBuyerName("", false)).toEqual({ ok: true, value: "" });
    expect(validateBuyerName("   ", false)).toEqual({ ok: true, value: "" });
    expect(validateBuyerName("  Bimo Pratama  ", true)).toEqual({
      ok: true,
      value: "Bimo Pratama",
    });
  });

  it("menolak kosong saat wajib, non-string, dan panjang melebihi 60 karakter", () => {
    expect(validateBuyerName("", true).ok).toBe(false);
    expect(validateBuyerName("   ", true).ok).toBe(false);
    expect(validateBuyerName(undefined, true).ok).toBe(false);
    expect(validateBuyerName(123, false).ok).toBe(false);
    expect(validateBuyerName("a".repeat(60), true)).toEqual({
      ok: true,
      value: "a".repeat(60),
    });
    expect(validateBuyerName("a".repeat(61), false).ok).toBe(false);
  });

  it("menolak nama pembeli yang diawali trigger formula Google Sheets", () => {
    const triggers = [
      "=SUM(A1:A2)",
      "+62812345",
      "-1+1",
      "@SUM(1,2)",
      "  =1+1",
      "\tBimo",
      "\rBimo",
      "\nBimo",
    ];
    for (const val of triggers) {
      expect(hasFormulaTriggerPrefix(val)).toBe(true);
      expect(validateBuyerName(val, true)).toEqual({
        ok: false,
        error: "Nama pembeli tidak boleh diawali karakter khusus (=, +, -, @).",
      });
      expect(validateBuyerName(val, false)).toEqual({
        ok: false,
        error: "Nama pembeli tidak boleh diawali karakter khusus (=, +, -, @).",
      });
    }

    const safeValues = ["Bimo + Sari", "a=b", "user@example.com", "dina-ultah", "", "   "];
    for (const val of safeValues) {
      expect(hasFormulaTriggerPrefix(val)).toBe(false);
    }
  });
});

describe("validateBuyerWhatsapp", () => {
  it("mengizinkan kosong saat opsional dan mengembalikan nomor ternormalisasi saat valid", () => {
    expect(validateBuyerWhatsapp("", false)).toEqual({ ok: true, value: "" });
    expect(validateBuyerWhatsapp(undefined, false)).toEqual({ ok: true, value: "" });
    expect(validateBuyerWhatsapp("0812-3456-7890", true)).toEqual({
      ok: true,
      value: "6281234567890",
    });
  });

  it("menolak kosong saat wajib dan menolak format nomor tidak valid", () => {
    expect(validateBuyerWhatsapp("", true).ok).toBe(false);
    expect(validateBuyerWhatsapp(undefined, true).ok).toBe(false);
    expect(validateBuyerWhatsapp(8123456789, false).ok).toBe(false);
    expect(validateBuyerWhatsapp("0812abc", false).ok).toBe(false);
    expect(validateBuyerWhatsapp("08123", true).ok).toBe(false);
  });
});

describe("validateOrderPasswordInput", () => {
  it("mengizinkan password kosong (opsional) dan password 4..60 karakter dengan hint <= 80", () => {
    expect(validateOrderPasswordInput("", "")).toEqual({
      ok: true,
      value: { password: "", hint: "" },
    });
    expect(validateOrderPasswordInput(undefined, undefined)).toEqual({
      ok: true,
      value: { password: "", hint: "" },
    });
    expect(validateOrderPasswordInput("1234", "  Empat angka  ")).toEqual({
      ok: true,
      value: { password: "1234", hint: "Empat angka" },
    });
    expect(validateOrderPasswordInput("p".repeat(60), "h".repeat(80))).toEqual({
      ok: true,
      value: { password: "p".repeat(60), hint: "h".repeat(80) },
    });
  });

  it("menolak password < 4 karakter, > 60 karakter, hanya spasi, non-string, atau hint > 80 karakter", () => {
    expect(validateOrderPasswordInput("123", "").ok).toBe(false);
    expect(validateOrderPasswordInput("    ", "").ok).toBe(false);
    expect(validateOrderPasswordInput("p".repeat(61), "").ok).toBe(false);
    expect(validateOrderPasswordInput(1234, "").ok).toBe(false);
    expect(validateOrderPasswordInput("1234", "h".repeat(81)).ok).toBe(false);
    expect(validateOrderPasswordInput("1234", 999).ok).toBe(false);
  });

  it("menolak petunjuk kata sandi yang diawali trigger formula Google Sheets", () => {
    const triggers = [
      "=1+1",
      "+hint",
      "-hint",
      "@hint",
      "  =cmd",
      "\thint",
      "\rhint",
      "\nhint",
    ];
    for (const hint of triggers) {
      expect(validateOrderPasswordInput("1234", hint)).toEqual({
        ok: false,
        error:
          "Petunjuk kata sandi tidak boleh diawali karakter khusus (=, +, -, @).",
      });
    }
  });
});

describe("createDefaultBirthdayStoryDraftContent & validateBirthdayStoryDraftContent", () => {
  it("membuat struktur awal kosong yang langsung lolos validasi draf", () => {
    const initial = createDefaultBirthdayStoryDraftContent();
    const res = validateBirthdayStoryDraftContent(initial);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.meta).toEqual({
        templateId: "birthday-story",
        schemaVersion: 1,
        lang: "id",
      });
      expect(res.value.photos).toEqual([]);
      expect(res.value.music).toEqual({ mode: "none" });
    }
  });

  it("mengizinkan draf setengah isi (teks kosong, kuis/surat aktif tapi masih kosong, embedUrl belum diisi)", () => {
    const partial = {
      meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
      recipient: { name: "Sari", nickname: "" },
      sender: { name: "" },
      music: { mode: "embed", embedUrl: "" },
      photos: [],
      scenes: {
        intro: { lines: [""] },
        quiz: {
          enabled: true,
          questions: [{ q: "", options: ["A"], correctIndex: 0 }],
        },
        letter: {
          enabled: true,
          paragraphs: [""],
          signature: "",
        },
        finale: {
          headline: "",
          polaroidPhotoIndex: 0,
          polaroidCaption: "",
        },
      },
    };
    const res = validateBirthdayStoryDraftContent(partial);
    expect(res.ok).toBe(true);
  });

  it("menormalkan embedUrl valid saat diisi dan menolak host embed yang tidak diizinkan", () => {
    const base = createDefaultBirthdayStoryDraftContent();
    const validEmbed = validateBirthdayStoryDraftContent({
      ...base,
      music: {
        mode: "embed",
        embedUrl: "https://youtu.be/dQw4w9WgXcQ",
      },
    });
    expect(validEmbed.ok).toBe(true);
    if (validEmbed.ok) {
      expect(validEmbed.value.music.embedUrl).toBe(
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      );
    }

    const badEmbed = validateBirthdayStoryDraftContent({
      ...base,
      music: {
        mode: "embed",
        embedUrl: "https://evil.example.com/track/123",
      },
    });
    expect(badEmbed.ok).toBe(false);
  });

  it("menolak field teks yang melebihi batas panjang maksimum", () => {
    const base = createDefaultBirthdayStoryDraftContent();
    const longRecipient = validateBirthdayStoryDraftContent({
      ...base,
      recipient: { name: "x".repeat(41), nickname: "" },
    });
    expect(longRecipient.ok).toBe(false);

    const longIntroLine = validateBirthdayStoryDraftContent({
      ...base,
      scenes: {
        ...base.scenes,
        intro: { lines: ["y".repeat(61)] },
      },
    });
    expect(longIntroLine.ok).toBe(false);

    const longHeadline = validateBirthdayStoryDraftContent({
      ...base,
      scenes: {
        ...base.scenes,
        finale: {
          headline: "z".repeat(41),
          polaroidPhotoIndex: 0,
          polaroidCaption: "",
        },
      },
    });
    expect(longHeadline.ok).toBe(false);

    const tooManyIntroLines = validateBirthdayStoryDraftContent({
      ...base,
      scenes: {
        ...base.scenes,
        intro: { lines: ["1", "2", "3", "4", "5"] },
      },
    });
    expect(tooManyIntroLines.ok).toBe(false);

    const tooManyLetterChars = validateBirthdayStoryDraftContent({
      ...base,
      scenes: {
        ...base.scenes,
        letter: {
          enabled: true,
          paragraphs: [
            "a".repeat(400),
            "b".repeat(400),
            "c".repeat(400),
            "d".repeat(301),
          ],
          signature: "",
        },
      },
    });
    expect(tooManyLetterChars.ok).toBe(false);

    const badPolaroidIndex = validateBirthdayStoryDraftContent({
      ...base,
      photos: [],
      scenes: {
        ...base.scenes,
        finale: {
          headline: "",
          polaroidPhotoIndex: 1,
          polaroidCaption: "",
        },
      },
    });
    expect(badPolaroidIndex.ok).toBe(false);
  });

  it("menolak assetId asing bila allowedAssetIds diberikan dan menerima assetId milik order", () => {
    const base = createDefaultBirthdayStoryDraftContent();
    const allowed = new Set(["ast_milik_1"]);

    const okRes = validateBirthdayStoryDraftContent(
      {
        ...base,
        photos: [{ assetId: "ast_milik_1", caption: "Taman" }],
      },
      { allowedAssetIds: allowed },
    );
    expect(okRes.ok).toBe(true);

    const foreignRes = validateBirthdayStoryDraftContent(
      {
        ...base,
        photos: [{ assetId: "ast_asing_99", caption: "Taman" }],
      },
      { allowedAssetIds: allowed },
    );
    expect(foreignRes.ok).toBe(false);
  });

  it("menolak konten draf yang serialisasi JSON-nya melebihi 50.000 karakter secara early return", () => {
    const oversized = {
      meta: { templateId: "invalid-template" },
      extraPadding: "a".repeat(MAX_CONTENT_JSON_CHARS),
    };
    const res = validateBirthdayStoryDraftContent(oversized);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors).toEqual([
        "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
      ]);
    }
  });
});

describe("createDefaultDraftContent & validasi draf multi-template", () => {
  it("membuat draf awal valid untuk birthday-story, anniversary, dan greeting-lite", () => {
    for (const templateId of ORDERABLE_TEMPLATE_IDS) {
      const initial = createDefaultDraftContent(templateId);
      const res = validateDraftContent(templateId, initial);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.meta.templateId).toBe(templateId);
      }
    }

    expect(createDefaultAnniversaryDraftContent().meta.templateId).toBe("anniversary");
    expect(createDefaultGreetingLiteDraftContent().meta.templateId).toBe("greeting-lite");
    expect(validateDraftContent("unknown", {}).ok).toBe(false);
  });

  it("validateAnniversaryDraftContent mengizinkan teks kosong & 0..8 timeline item, namun menolak batas max & photoIndex invalid", () => {
    const base = createDefaultAnniversaryDraftContent();
    expect(validateAnniversaryDraftContent(base).ok).toBe(true);

    const partial = {
      ...base,
      scenes: {
        ...base.scenes,
        letter: { enabled: true, text: "" },
        interactive: {
          enabled: true,
          question: "",
          yesLabel: "",
          noLabel: "",
          afterYes: "",
        },
        timeline: {
          items: [{ date: "", title: "", text: "", photoIndex: null }],
        },
      },
    };
    expect(validateAnniversaryDraftContent(partial).ok).toBe(true);

    const tooManyPhotos = {
      ...base,
      photos: Array.from({ length: 13 }, (_, i) => ({
        assetId: `ast_${i}`,
        caption: "",
      })),
    };
    expect(validateAnniversaryDraftContent(tooManyPhotos).ok).toBe(false);

    const tooManyTimeline = {
      ...base,
      scenes: {
        ...base.scenes,
        timeline: {
          items: Array.from({ length: 9 }, () => ({
            date: "",
            title: "",
            text: "",
            photoIndex: null,
          })),
        },
      },
    };
    expect(validateAnniversaryDraftContent(tooManyTimeline).ok).toBe(false);

    const badPhotoIndex = {
      ...base,
      photos: [{ assetId: "ast_1", caption: "" }],
      scenes: {
        ...base.scenes,
        timeline: {
          items: [{ date: "", title: "Momen", text: "Teks", photoIndex: 1 }],
        },
      },
    };
    expect(validateAnniversaryDraftContent(badPhotoIndex).ok).toBe(false);

    const longLetter = {
      ...base,
      scenes: {
        ...base.scenes,
        letter: { enabled: true, text: "a".repeat(1501) },
      },
    };
    expect(validateAnniversaryDraftContent(longLetter).ok).toBe(false);
  });

  it("validateGreetingLiteDraftContent mengizinkan teks kosong, tapi menolak > 4 foto dan message.text > 900", () => {
    const base = createDefaultGreetingLiteDraftContent();
    expect(validateGreetingLiteDraftContent(base).ok).toBe(true);

    const fourPhotos = {
      ...base,
      photos: Array.from({ length: 4 }, (_, i) => ({
        assetId: `ast_${i}`,
        caption: "",
      })),
    };
    expect(
      validateGreetingLiteDraftContent(fourPhotos, {
        allowedAssetIds: new Set(["ast_0", "ast_1", "ast_2", "ast_3"]),
      }).ok,
    ).toBe(true);

    const fivePhotos = {
      ...base,
      photos: Array.from({ length: 5 }, (_, i) => ({
        assetId: `ast_${i}`,
        caption: "",
      })),
    };
    expect(validateGreetingLiteDraftContent(fivePhotos).ok).toBe(false);

    const longMessage = {
      ...base,
      scenes: {
        ...base.scenes,
        message: { text: "m".repeat(901) },
      },
    };
    expect(validateGreetingLiteDraftContent(longMessage).ok).toBe(false);
  });
});
