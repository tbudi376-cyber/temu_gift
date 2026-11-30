import { describe, expect, it } from "vitest";
import {
  MAX_CONTENT_JSON_CHARS,
  type MotionStyle,
  type ThemePresetId,
  validateBirthdayStoryContent,
  validateThemeConfig,
} from "../src/core/gift-validation";

function createValidPayload() {
  return {
    meta: {
      templateId: "birthday-story",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: "Sari",
      nickname: "Sar",
    },
    sender: {
      name: "Bimo",
    },
    music: {
      mode: "embed",
      embedUrl: "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc",
    },
    photos: [
      { assetId: "asset_01", caption: "Hari ulang tahun di taman" },
      { assetId: "asset_02", caption: "Kue pertama" },
    ],
    scenes: {
      intro: {
        lines: ["Hai Sari,", "", "Ada cerita kecil buat kamu."],
      },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "Apa minuman favorit kita saat nongkrong?",
            options: ["Kopi susu", "Teh tarik", "Matcha"],
            correctIndex: 0,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: [
          "Selamat ulang tahun, Sari.",
          "Semoga tahun ini membawa banyak ketenangan dan kebahagiaan.",
        ],
        signature: "Dari Bimo",
      },
      finale: {
        headline: "Selamat Ulang Tahun!",
        polaroidPhotoIndex: 1,
        polaroidCaption: "Kenangan manis",
      },
    },
  };
}

describe("MAX_CONTENT_JSON_CHARS", () => {
  it("bernilai tepat 50_000", () => {
    expect(MAX_CONTENT_JSON_CHARS).toBe(50_000);
  });
});

describe("validateThemeConfig", () => {
  const presets: readonly ThemePresetId[] = [
    "rose",
    "midnight-gold",
    "sage",
    "sunset",
    "ocean",
  ];
  const motions: readonly MotionStyle[] = ["calm", "playful", "cinematic"];

  it("meluluskan seluruh kombinasi 5 preset × 3 gaya gerak", () => {
    for (const presetId of presets) {
      for (const motion of motions) {
        const res = validateThemeConfig({ presetId, motion });
        expect(res).toEqual({
          ok: true,
          value: { presetId, motion },
        });
      }
    }
  });

  it("menghapus properti tambahan yang tidak dikenal pada konfigurasi tema", () => {
    const res = validateThemeConfig({
      presetId: "rose",
      motion: "calm",
      extra: "abaikan",
    });
    expect(res).toEqual({
      ok: true,
      value: { presetId: "rose", motion: "calm" },
    });
  });

  it("menolak input bukan objek serta presetId atau motion asing", () => {
    expect(validateThemeConfig(null).ok).toBe(false);
    expect(validateThemeConfig([]).ok).toBe(false);
    expect(validateThemeConfig("rose").ok).toBe(false);

    const badPreset = validateThemeConfig({ presetId: "neon", motion: "calm" });
    expect(badPreset.ok).toBe(false);
    if (!badPreset.ok) {
      expect(badPreset.errors.length).toBeGreaterThanOrEqual(1);
    }

    const badMotion = validateThemeConfig({
      presetId: "ocean",
      motion: "bouncy",
    });
    expect(badMotion.ok).toBe(false);
    if (!badMotion.ok) {
      expect(badMotion.errors.length).toBeGreaterThanOrEqual(1);
    }

    const bothBad = validateThemeConfig({
      presetId: "unknown",
      motion: "fast",
    });
    expect(bothBad.ok).toBe(false);
    if (!bothBad.ok) {
      expect(bothBad.errors.length).toBe(2);
    }
  });
});

describe("validateBirthdayStoryContent — Kasus Valid", () => {
  it("menerima payload birthday-story lengkap dan menormalisasi URL embed Spotify", () => {
    const payload = createValidPayload();
    const res = validateBirthdayStoryContent(payload, {
      allowedAssetIds: new Set(["asset_01", "asset_02", "asset_03"]),
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.meta).toEqual({
        templateId: "birthday-story",
        schemaVersion: 1,
        lang: "id",
      });
      expect(res.value.music).toEqual({
        mode: "embed",
        embedUrl:
          "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT?utm_source=generator",
      });
      expect(res.value.scenes.intro.lines).toEqual([
        "Hai Sari,",
        "",
        "Ada cerita kecil buat kamu.",
      ]);
    }
  });

  it("menerima mode musik library dan none serta menormalisasi URL YouTube", () => {
    const libraryPayload = createValidPayload();
    libraryPayload.music = { mode: "library", trackId: "lofi-hangat-01" } as never;
    const libRes = validateBirthdayStoryContent(libraryPayload);
    expect(libRes.ok).toBe(true);
    if (libRes.ok) {
      expect(libRes.value.music).toEqual({
        mode: "library",
        trackId: "lofi-hangat-01",
      });
    }

    const nonePayload = createValidPayload();
    nonePayload.music = { mode: "none" } as never;
    const noneRes = validateBirthdayStoryContent(nonePayload);
    expect(noneRes.ok).toBe(true);
    if (noneRes.ok) {
      expect(noneRes.value.music).toEqual({ mode: "none" });
    }

    const ytPayload = createValidPayload();
    ytPayload.music = {
      mode: "embed",
      embedUrl: "https://youtu.be/dQw4w9WgXcQ",
    };
    const ytRes = validateBirthdayStoryContent(ytPayload);
    expect(ytRes.ok).toBe(true);
    if (ytRes.ok) {
      expect(ytRes.value.music).toEqual({
        mode: "embed",
        embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      });
    }
  });

  it("menerima quiz.enabled: false (questions kosong), letter.enabled: false (paragraphs kosong), dan photos kosong dengan polaroidPhotoIndex 0", () => {
    const payload = createValidPayload();
    payload.photos = [];
    payload.scenes.quiz = { enabled: false, questions: [] };
    payload.scenes.letter = { enabled: false, paragraphs: [], signature: "" };
    payload.scenes.finale.polaroidPhotoIndex = 0;

    const res = validateBirthdayStoryContent(payload);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.photos).toEqual([]);
      expect(res.value.scenes.quiz).toEqual({ enabled: false, questions: [] });
      expect(res.value.scenes.letter).toEqual({
        enabled: false,
        paragraphs: [],
        signature: "",
      });
    }
  });

  it("memangkas spasi pinggir teks pada field string", () => {
    const payload = createValidPayload();
    payload.recipient.name = "  Sari  ";
    payload.recipient.nickname = "  Sar  ";
    payload.sender.name = "  Bimo  ";
    payload.scenes.finale.headline = "  Selamat Ulang Tahun!  ";

    const res = validateBirthdayStoryContent(payload);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.recipient.name).toBe("Sari");
      expect(res.value.recipient.nickname).toBe("Sar");
      expect(res.value.sender.name).toBe("Bimo");
      expect(res.value.scenes.finale.headline).toBe("Selamat Ulang Tahun!");
    }
  });
});

describe("validateBirthdayStoryContent — Penolakan", () => {
  it("menolak nilai akar yang bukan objek JSON", () => {
    expect(validateBirthdayStoryContent(null).ok).toBe(false);
    expect(validateBirthdayStoryContent("teks").ok).toBe(false);
    expect(validateBirthdayStoryContent([]).ok).toBe(false);
  });

  it("menolak meta.templateId selain birthday-story, schemaVersion salah, atau lang salah", () => {
    const badTemplate = createValidPayload();
    badTemplate.meta.templateId = "anniversary";
    expect(validateBirthdayStoryContent(badTemplate).ok).toBe(false);

    const badSchema = createValidPayload();
    badSchema.meta.schemaVersion = 2;
    expect(validateBirthdayStoryContent(badSchema).ok).toBe(false);

    const badLang = createValidPayload();
    badLang.meta.lang = "en";
    expect(validateBirthdayStoryContent(badLang).ok).toBe(false);
  });

  it("menolak recipient.name dan sender.name kosong atau > 40 karakter, serta nickname > 30 karakter", () => {
    const emptyRecipient = createValidPayload();
    emptyRecipient.recipient.name = "   ";
    expect(validateBirthdayStoryContent(emptyRecipient).ok).toBe(false);

    const longRecipient = createValidPayload();
    longRecipient.recipient.name = "a".repeat(41);
    expect(validateBirthdayStoryContent(longRecipient).ok).toBe(false);

    const longNickname = createValidPayload();
    longNickname.recipient.nickname = "b".repeat(31);
    expect(validateBirthdayStoryContent(longNickname).ok).toBe(false);

    const emptySender = createValidPayload();
    emptySender.sender.name = "";
    expect(validateBirthdayStoryContent(emptySender).ok).toBe(false);

    const longSender = createValidPayload();
    longSender.sender.name = "c".repeat(41);
    expect(validateBirthdayStoryContent(longSender).ok).toBe(false);
  });

  it("menolak photos.length > 12 dan assetId di luar allowedAssetIds", () => {
    const tooManyPhotos = createValidPayload();
    tooManyPhotos.photos = Array.from({ length: 13 }, (_, idx) => ({
      assetId: `asset_${idx + 1}`,
      caption: "",
    }));
    expect(validateBirthdayStoryContent(tooManyPhotos).ok).toBe(false);

    const foreignAsset = createValidPayload();
    const resForeign = validateBirthdayStoryContent(foreignAsset, {
      allowedAssetIds: new Set(["asset_01"]),
    });
    expect(resForeign.ok).toBe(false);
    if (!resForeign.ok) {
      expect(resForeign.errors.some((e) => e.includes("asset_02"))).toBe(true);
    }
  });

  it("menolak intro.lines kosong, > 4 baris, baris > 60 karakter, atau semua baris kosong", () => {
    const emptyLines = createValidPayload();
    emptyLines.scenes.intro.lines = [];
    expect(validateBirthdayStoryContent(emptyLines).ok).toBe(false);

    const tooManyLines = createValidPayload();
    tooManyLines.scenes.intro.lines = ["1", "2", "3", "4", "5"];
    expect(validateBirthdayStoryContent(tooManyLines).ok).toBe(false);

    const allPauseLines = createValidPayload();
    allPauseLines.scenes.intro.lines = ["", "   "];
    expect(validateBirthdayStoryContent(allPauseLines).ok).toBe(false);

    const longLine = createValidPayload();
    longLine.scenes.intro.lines = ["x".repeat(61)];
    expect(validateBirthdayStoryContent(longLine).ok).toBe(false);
  });

  it("menolak quiz tidak valid: enabled tanpa soal, > 5 soal, opsi < 2 atau > 4, dan correctIndex di luar batas", () => {
    const enabledEmpty = createValidPayload();
    enabledEmpty.scenes.quiz = { enabled: true, questions: [] };
    expect(validateBirthdayStoryContent(enabledEmpty).ok).toBe(false);

    const tooManyQuestions = createValidPayload();
    tooManyQuestions.scenes.quiz.questions = Array.from({ length: 6 }, (_, i) => ({
      q: `Soal ${i + 1}`,
      options: ["A", "B"],
      correctIndex: 0,
    }));
    expect(validateBirthdayStoryContent(tooManyQuestions).ok).toBe(false);

    const tooFewOptions = createValidPayload();
    tooFewOptions.scenes.quiz.questions[0].options = ["Satu"];
    expect(validateBirthdayStoryContent(tooFewOptions).ok).toBe(false);

    const tooManyOptions = createValidPayload();
    tooManyOptions.scenes.quiz.questions[0].options = ["1", "2", "3", "4", "5"];
    expect(validateBirthdayStoryContent(tooManyOptions).ok).toBe(false);

    const outOfRangeIndex = createValidPayload();
    outOfRangeIndex.scenes.quiz.questions[0].correctIndex = 3;
    expect(validateBirthdayStoryContent(outOfRangeIndex).ok).toBe(false);

    const negativeIndex = createValidPayload();
    negativeIndex.scenes.quiz.questions[0].correctIndex = -1;
    expect(validateBirthdayStoryContent(negativeIndex).ok).toBe(false);
  });

  it("menolak letter tidak valid: enabled tanpa paragraf, > 8 paragraf, satu paragraf > 400 char, atau total > 1500 char", () => {
    const enabledEmpty = createValidPayload();
    enabledEmpty.scenes.letter = { enabled: true, paragraphs: [], signature: "" };
    expect(validateBirthdayStoryContent(enabledEmpty).ok).toBe(false);

    const tooManyParagraphs = createValidPayload();
    tooManyParagraphs.scenes.letter.paragraphs = Array.from(
      { length: 9 },
      (_, i) => `Paragraf ${i + 1}`,
    );
    expect(validateBirthdayStoryContent(tooManyParagraphs).ok).toBe(false);

    const tooLongParagraph = createValidPayload();
    tooLongParagraph.scenes.letter.paragraphs = ["p".repeat(401)];
    expect(validateBirthdayStoryContent(tooLongParagraph).ok).toBe(false);

    const tooLongTotal = createValidPayload();
    tooLongTotal.scenes.letter.paragraphs = [
      "a".repeat(380),
      "b".repeat(380),
      "c".repeat(380),
      "d".repeat(380),
    ];
    expect(validateBirthdayStoryContent(tooLongTotal).ok).toBe(false);

    const disabledInvalidParagraph = createValidPayload();
    disabledInvalidParagraph.scenes.letter = {
      enabled: false,
      paragraphs: ["z".repeat(401)],
      signature: "",
    };
    expect(validateBirthdayStoryContent(disabledInvalidParagraph).ok).toBe(false);
  });

  it("menolak finale.headline > 40 char dan polaroidPhotoIndex di luar jumlah foto", () => {
    const longHeadline = createValidPayload();
    longHeadline.scenes.finale.headline = "h".repeat(41);
    expect(validateBirthdayStoryContent(longHeadline).ok).toBe(false);

    const indexOutOfRange = createValidPayload();
    indexOutOfRange.scenes.finale.polaroidPhotoIndex = 2; // photos.length === 2
    expect(validateBirthdayStoryContent(indexOutOfRange).ok).toBe(false);

    const indexWhenNoPhotos = createValidPayload();
    indexWhenNoPhotos.photos = [];
    indexWhenNoPhotos.scenes.finale.polaroidPhotoIndex = 1;
    expect(validateBirthdayStoryContent(indexWhenNoPhotos).ok).toBe(false);
  });

  it("menolak embedUrl non-whitelist atau mode library tanpa trackId", () => {
    const badEmbed = createValidPayload();
    badEmbed.music = {
      mode: "embed",
      embedUrl: "https://evil.com/track/4cOdK2wGLETKBW3PvgPWqT",
    };
    expect(validateBirthdayStoryContent(badEmbed).ok).toBe(false);

    const badLibrary = createValidPayload();
    badLibrary.music = { mode: "library", trackId: "   " } as never;
    expect(validateBirthdayStoryContent(badLibrary).ok).toBe(false);
  });

  it("menolak payload yang ukuran serialisasi JSON-nya melebihi 50.000 karakter secara early return", () => {
    const oversized = {
      recipient: null,
      extraOverflow: "x".repeat(50_001),
    };
    const res = validateBirthdayStoryContent(oversized);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors).toEqual([
        "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
      ]);
    }
  });
});
