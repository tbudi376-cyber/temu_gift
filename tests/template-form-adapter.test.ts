import { describe, expect, it } from "vitest";
import {
  getTemplateTextField,
  isAnniversaryContent,
  isBirthdayStoryContent,
  isGreetingLiteContent,
  mapTemplateZodPathToStepId,
  normalizeTemplateInitialContent,
  prepareTemplateContentForPayload,
  setTemplateTextField,
  syncContentAfterPhotoChange,
  validateTemplateContentStep,
} from "@/lib/template-form-adapter";
import type { AnyGiftContent } from "@/templates";
import { anniversaryTemplate } from "@/templates/anniversary";
import { anniversaryDemoContent } from "@/templates/anniversary/demo";
import { birthdayStoryTemplate } from "@/templates/birthday-story";
import { birthdayStoryDemoContent } from "@/templates/birthday-story/demo";
import { greetingLiteTemplate } from "@/templates/greeting-lite";
import { greetingLiteDemoContent } from "@/templates/greeting-lite/demo";

describe("normalizeTemplateInitialContent & prepareTemplateContentForPayload", () => {
  it("menormalisasi dan menyiapkan payload birthday-story dengan batas dan fallback draft", () => {
    const normalized = normalizeTemplateInitialContent(
      birthdayStoryTemplate,
      {
        ...birthdayStoryDemoContent,
        scenes: {
          ...birthdayStoryDemoContent.scenes,
          quiz: { enabled: false, questions: birthdayStoryDemoContent.scenes.quiz.questions },
          letter: { enabled: false, paragraphs: ["Rahasia"], signature: "Bimo" },
          finale: {
            headline: "",
            polaroidPhotoIndex: 99,
            polaroidCaption: "Kenangan",
          },
        },
      },
      [{ assetId: "p1", caption: "Foto 1" }],
      "draft",
    );

    expect(normalized.meta.templateId).toBe("birthday-story");
    if (!isBirthdayStoryContent(normalized)) {
      throw new Error("Expected birthday-story");
    }
    expect(normalized.scenes.finale.headline).toBe("Selamat Ulang Tahun!");
    expect(normalized.scenes.finale.polaroidPhotoIndex).toBe(0);

    const payload = prepareTemplateContentForPayload(normalized);
    if (!isBirthdayStoryContent(payload)) {
      throw new Error("Expected birthday-story");
    }
    expect(payload.scenes.quiz.questions).toEqual([]);
    expect(payload.scenes.letter.paragraphs).toEqual([]);
    expect(payload.scenes.letter.signature).toBe("");
  });

  it("menormalisasi draf kosong anniversary dari backend dan membersihkan field nonaktif di payload", () => {
    const normalized = normalizeTemplateInitialContent(
      anniversaryTemplate,
      {
        meta: { templateId: "anniversary", schemaVersion: 1, lang: "id" },
        recipient: { name: "Rani", nickname: "" },
        sender: { name: "Dito" },
        music: { mode: "none" },
        photos: [],
        scenes: {
          loading: { text: "" },
          hook: { text: "Siap?", nickname: "" },
          hero: { title: "Dua Tahun", subtitle: "", cta: "" },
          timeline: {
            items: [
              { date: "2024", title: "Momen 1", text: "Cerita 1", photoIndex: 4 },
            ],
          },
          gallery: { enabled: true, captionsFromPhotos: true },
          letter: { enabled: false, text: "Masih ada teks lama" },
          interactive: {
            enabled: false,
            question: "Pertanyaan lama?",
            yesLabel: "Ya",
            noLabel: "Tidak",
            afterYes: "Sip",
          },
          closing: { headline: "Selamanya", date: "", message: "" },
        },
      },
      [
        { assetId: "a1", caption: "Satu" },
        { assetId: "a2", caption: "Dua" },
      ],
      "draft",
    );

    expect(normalized.meta.templateId).toBe("anniversary");
    if (!isAnniversaryContent(normalized)) {
      throw new Error("Expected anniversary");
    }
    expect(normalized.scenes.loading.text).toBe("Membuka lembar kenangan kita...");
    expect(normalized.scenes.hero.cta).toBe("Telusuri Cerita");
    expect(normalized.scenes.timeline.items).toHaveLength(3);
    expect(normalized.scenes.timeline.items[0].photoIndex).toBeNull();
    expect(normalized.scenes.letter.enabled).toBe(false);
    expect(normalized.scenes.interactive.enabled).toBe(false);

    const payload = prepareTemplateContentForPayload(normalized);
    if (!isAnniversaryContent(payload)) {
      throw new Error("Expected anniversary");
    }
    expect(payload.scenes.letter).toEqual({ enabled: false, text: "" });
    expect(payload.scenes.interactive).toEqual({
      enabled: false,
      question: "",
      yesLabel: "",
      noLabel: "",
      afterYes: "",
    });
  });

  it("membatasi photos ke maksimal 4 pada greeting-lite saat normalize dan prepare", () => {
    const sixPhotos = Array.from({ length: 6 }, (_, i) => ({
      assetId: `g-${i + 1}`,
      caption: `Foto ${i + 1}`,
    }));

    const normalized = normalizeTemplateInitialContent(
      greetingLiteTemplate,
      {
        ...greetingLiteDemoContent,
        photos: sixPhotos,
        scenes: {
          ...greetingLiteDemoContent.scenes,
          occasion: "invalid_occasion",
        },
      },
      sixPhotos,
      "draft",
    );

    expect(normalized.meta.templateId).toBe("greeting-lite");
    expect(normalized.photos).toHaveLength(4);
    if (!isGreetingLiteContent(normalized)) {
      throw new Error("Expected greeting-lite");
    }
    expect(normalized.scenes.occasion).toBe("ulang_tahun");

    const payload = prepareTemplateContentForPayload({
      ...normalized,
      photos: sixPhotos,
    });
    expect(payload.photos).toHaveLength(4);
    expect(payload.photos.map((p) => p.assetId)).toEqual(["g-1", "g-2", "g-3", "g-4"]);
  });
});

describe("syncContentAfterPhotoChange (paritas dengan handleDeletePhoto Apps Script)", () => {
  it("menjaga polaroidPhotoIndex birthday-story secara identik dengan handleDeletePhoto", () => {
    const basePhotos = [
      { assetId: "p0", caption: "" },
      { assetId: "p1", caption: "" },
      { assetId: "p2", caption: "" },
      { assetId: "p3", caption: "" },
    ];
    const base = {
      ...birthdayStoryDemoContent,
      photos: basePhotos,
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        finale: {
          ...birthdayStoryDemoContent.scenes.finale,
          polaroidPhotoIndex: 2,
        },
      },
    };

    // Hapus indeks 0 (< 2) -> geser jadi 1
    const afterDeleteBefore = syncContentAfterPhotoChange(
      base,
      basePhotos.filter((_, idx) => idx !== 0),
      0,
    );
    if (!isBirthdayStoryContent(afterDeleteBefore)) {
      throw new Error("Expected birthday-story");
    }
    expect(afterDeleteBefore.scenes.finale.polaroidPhotoIndex).toBe(1);

    // Hapus indeks 2 (=== 2) -> reset ke 0
    const afterDeleteSame = syncContentAfterPhotoChange(
      base,
      basePhotos.filter((_, idx) => idx !== 2),
      2,
    );
    if (!isBirthdayStoryContent(afterDeleteSame)) {
      throw new Error("Expected birthday-story");
    }
    expect(afterDeleteSame.scenes.finale.polaroidPhotoIndex).toBe(0);

    // Hapus indeks 3 (> 2) -> tetap 2
    const afterDeleteAfter = syncContentAfterPhotoChange(
      base,
      basePhotos.filter((_, idx) => idx !== 3),
      3,
    );
    if (!isBirthdayStoryContent(afterDeleteAfter)) {
      throw new Error("Expected birthday-story");
    }
    expect(afterDeleteAfter.scenes.finale.polaroidPhotoIndex).toBe(2);

    // Semua foto terhapus -> reset ke 0
    const afterDeleteAll = syncContentAfterPhotoChange(base, [], 0);
    if (!isBirthdayStoryContent(afterDeleteAll)) {
      throw new Error("Expected birthday-story");
    }
    expect(afterDeleteAll.scenes.finale.polaroidPhotoIndex).toBe(0);
  });

  it("menggeser dan mengosongkan timeline.items[].photoIndex pada anniversary saat foto dihapus", () => {
    const basePhotos = [
      { assetId: "a0", caption: "" },
      { assetId: "a1", caption: "" },
      { assetId: "a2", caption: "" },
      { assetId: "a3", caption: "" },
    ];
    const base = {
      ...anniversaryDemoContent,
      photos: basePhotos,
      scenes: {
        ...anniversaryDemoContent.scenes,
        timeline: {
          items: [
            { date: "1", title: "M1", text: "T1", photoIndex: 0 },
            { date: "2", title: "M2", text: "T2", photoIndex: 1 },
            { date: "3", title: "M3", text: "T3", photoIndex: 2 },
            { date: "4", title: "M4", text: "T4", photoIndex: null },
          ],
        },
      },
    };

    // Foto indeks 1 dihapus -> [0, 1, 2, null] menjadi [0, null, 1, null]
    const nextPhotos = basePhotos.filter((_, idx) => idx !== 1);
    const synced = syncContentAfterPhotoChange(base, nextPhotos, 1);

    if (!isAnniversaryContent(synced)) {
      throw new Error("Expected anniversary");
    }
    expect(synced.photos).toHaveLength(3);
    expect(synced.scenes.timeline.items.map((item) => item.photoIndex)).toEqual([
      0,
      null,
      1,
      null,
    ]);

    // Bila semua foto dihapus, seluruh photoIndex menjadi null
    const emptySynced = syncContentAfterPhotoChange(synced, [], 0);
    if (!isAnniversaryContent(emptySynced)) {
      throw new Error("Expected anniversary");
    }
    expect(emptySynced.scenes.timeline.items.map((item) => item.photoIndex)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("memperbarui photos pada greeting-lite dengan batas maksimal 4 foto", () => {
    const fivePhotos = Array.from({ length: 5 }, (_, i) => ({
      assetId: `g-${i}`,
      caption: "",
    }));
    const synced = syncContentAfterPhotoChange(greetingLiteDemoContent, fivePhotos);
    expect(synced.photos).toHaveLength(4);
  });

  it("mengabaikan deletedIndex negatif (< 0) saat menyinkronkan polaroid maupun timeline", () => {
    const bdayWithPolaroid = {
      ...birthdayStoryDemoContent,
      photos: [
        { assetId: "p0", caption: "" },
        { assetId: "p1", caption: "" },
      ],
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        finale: {
          ...birthdayStoryDemoContent.scenes.finale,
          polaroidPhotoIndex: 1,
        },
      },
    };
    const bdaySynced = syncContentAfterPhotoChange(
      bdayWithPolaroid,
      bdayWithPolaroid.photos,
      -1,
    );
    if (!isBirthdayStoryContent(bdaySynced)) {
      throw new Error("Expected birthday-story");
    }
    expect(bdaySynced.scenes.finale.polaroidPhotoIndex).toBe(1);

    const annivWithTimelinePhoto = {
      ...anniversaryDemoContent,
      photos: [
        { assetId: "a0", caption: "" },
        { assetId: "a1", caption: "" },
      ],
      scenes: {
        ...anniversaryDemoContent.scenes,
        timeline: {
          items: [
            { date: "1", title: "M1", text: "T1", photoIndex: 0 },
            { date: "2", title: "M2", text: "T2", photoIndex: 1 },
            { date: "3", title: "M3", text: "T3", photoIndex: null },
          ],
        },
      },
    };
    const annivSynced = syncContentAfterPhotoChange(
      annivWithTimelinePhoto,
      annivWithTimelinePhoto.photos,
      -1,
    );
    if (!isAnniversaryContent(annivSynced)) {
      throw new Error("Expected anniversary");
    }
    expect(annivSynced.scenes.timeline.items.map((i) => i.photoIndex)).toEqual([
      0,
      1,
      null,
    ]);
  });
});

describe("getTemplateTextField & setTemplateTextField", () => {
  it("membaca dan memperbarui semua field text/textarea untuk birthday-story", () => {
    const fields = [
      "recipient.name",
      "recipient.nickname",
      "sender.name",
      "scenes.finale.headline",
      "scenes.finale.polaroidCaption",
    ];
    let current: AnyGiftContent = birthdayStoryTemplate.createEmptyContent();
    for (const field of fields) {
      const nextValue = `Nilai ${field}`;
      current = setTemplateTextField(current, field, nextValue);
      expect(getTemplateTextField(current, field)).toBe(nextValue);
    }
    expect(getTemplateTextField(current, "tidak.ada")).toBe("");
    expect(setTemplateTextField(current, "tidak.ada", "x")).toBe(current);
  });

  it("membaca dan memperbarui semua field text/textarea untuk anniversary", () => {
    const fields = [
      "recipient.name",
      "recipient.nickname",
      "sender.name",
      "scenes.loading.text",
      "scenes.hook.text",
      "scenes.hook.nickname",
      "scenes.hero.title",
      "scenes.hero.subtitle",
      "scenes.hero.cta",
      "scenes.closing.headline",
      "scenes.closing.date",
      "scenes.closing.message",
    ];
    let current: AnyGiftContent = anniversaryTemplate.createEmptyContent();
    for (const field of fields) {
      const nextValue = `Isi ${field}`;
      current = setTemplateTextField(current, field, nextValue);
      expect(getTemplateTextField(current, field)).toBe(nextValue);
    }
    expect(getTemplateTextField(current, "scenes.finale.headline")).toBe("");
  });

  it("membaca dan memperbarui semua field text/textarea untuk greeting-lite", () => {
    const fields = [
      "recipient.name",
      "recipient.nickname",
      "sender.name",
      "scenes.cover.title",
      "scenes.message.text",
      "scenes.closing.text",
      "scenes.closing.signature",
    ];
    let current: AnyGiftContent = greetingLiteTemplate.createEmptyContent();
    for (const field of fields) {
      const nextValue = `Teks ${field}`;
      current = setTemplateTextField(current, field, nextValue);
      expect(getTemplateTextField(current, field)).toBe(nextValue);
    }
    expect(getTemplateTextField(current, "scenes.hero.title")).toBe("");
  });
});

describe("mapTemplateZodPathToStepId", () => {
  it("memetakan seluruh path birthday-story, anniversary, dan greeting-lite ke stepId yang tepat", () => {
    // birthday-story
    expect(mapTemplateZodPathToStepId("birthday-story", ["recipient", "name"])).toBe("identitas");
    expect(mapTemplateZodPathToStepId("birthday-story", ["scenes", "intro", "lines"])).toBe("pembuka-kuis");
    expect(mapTemplateZodPathToStepId("birthday-story", ["scenes", "quiz", "questions"])).toBe("pembuka-kuis");
    expect(mapTemplateZodPathToStepId("birthday-story", ["scenes", "letter", "paragraphs"])).toBe("surat-penutup");
    expect(mapTemplateZodPathToStepId("birthday-story", ["scenes", "finale", "headline"])).toBe("surat-penutup");
    expect(mapTemplateZodPathToStepId("birthday-story", ["photos"])).toBe("foto");
    expect(mapTemplateZodPathToStepId("birthday-story", ["theme", "presetId"])).toBe("gaya-musik");
    expect(mapTemplateZodPathToStepId("birthday-story", ["music", "embedUrl"])).toBe("gaya-musik");
    expect(mapTemplateZodPathToStepId("birthday-story", ["buyerWhatsapp"])).toBe("privasi-kirim");

    // anniversary
    expect(mapTemplateZodPathToStepId("anniversary", ["sender", "name"])).toBe("identitas");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "loading", "text"])).toBe("pembuka-hero");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "hook", "text"])).toBe("pembuka-hero");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "hero", "title"])).toBe("pembuka-hero");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "timeline", "items", 0, "title"])).toBe("linimasa");
    expect(mapTemplateZodPathToStepId("anniversary", ["photos"])).toBe("galeri-foto");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "gallery", "enabled"])).toBe("galeri-foto");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "letter", "text"])).toBe("surat-interaktif");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "interactive", "question"])).toBe("surat-interaktif");
    expect(mapTemplateZodPathToStepId("anniversary", ["scenes", "closing", "headline"])).toBe("penutup-gaya");
    expect(mapTemplateZodPathToStepId("anniversary", ["theme", "presetId"])).toBe("penutup-gaya");
    expect(mapTemplateZodPathToStepId("anniversary", ["music", "trackId"])).toBe("penutup-gaya");
    expect(mapTemplateZodPathToStepId("anniversary", ["acceptedTerms"])).toBe("privasi-kirim");

    // greeting-lite
    expect(mapTemplateZodPathToStepId("greeting-lite", ["recipient", "name"])).toBe("identitas");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["scenes", "occasion"])).toBe("ucapan");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["scenes", "cover", "title"])).toBe("ucapan");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["scenes", "message", "text"])).toBe("ucapan");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["scenes", "closing", "text"])).toBe("ucapan");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["photos"])).toBe("foto");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["scenes", "photos", "enabled"])).toBe("foto");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["theme", "motion"])).toBe("gaya-musik");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["music", "mode"])).toBe("gaya-musik");
    expect(mapTemplateZodPathToStepId("greeting-lite", ["customSlug"])).toBe("privasi-kirim");
  });
});

describe("validateTemplateContentStep", () => {
  it("memvalidasi seluruh step konten pada anniversary", () => {
    const emptyAnniv = anniversaryTemplate.createEmptyContent();

    expect(validateTemplateContentStep(emptyAnniv, "identitas").length).toBeGreaterThanOrEqual(2);
    expect(validateTemplateContentStep(emptyAnniv, "pembuka-hero").length).toBeGreaterThanOrEqual(2);
    expect(validateTemplateContentStep(emptyAnniv, "linimasa").length).toBeGreaterThanOrEqual(6);
    expect(validateTemplateContentStep(emptyAnniv, "surat-interaktif").length).toBeGreaterThanOrEqual(3);
    expect(validateTemplateContentStep(emptyAnniv, "penutup-gaya").length).toBeGreaterThanOrEqual(1);

    // Demo valid untuk semua step
    for (const step of anniversaryTemplate.formSteps) {
      expect(validateTemplateContentStep(anniversaryDemoContent, step.id)).toEqual([]);
    }

    // Saat letter & interactive nonaktif, surat-interaktif lulus walau field kosong
    const disabledOptional = {
      ...emptyAnniv,
      scenes: {
        ...emptyAnniv.scenes,
        letter: { enabled: false, text: "" },
        interactive: {
          enabled: false,
          question: "",
          yesLabel: "",
          noLabel: "",
          afterYes: "",
        },
      },
    };
    expect(validateTemplateContentStep(disabledOptional, "surat-interaktif")).toEqual([]);
  });

  it("memvalidasi seluruh step konten pada greeting-lite", () => {
    const emptyGreeting = greetingLiteTemplate.createEmptyContent();

    expect(validateTemplateContentStep(emptyGreeting, "identitas").length).toBeGreaterThanOrEqual(2);
    expect(validateTemplateContentStep(emptyGreeting, "ucapan").length).toBeGreaterThanOrEqual(1);

    // Demo valid untuk semua step
    for (const step of greetingLiteTemplate.formSteps) {
      expect(validateTemplateContentStep(greetingLiteDemoContent, step.id)).toEqual([]);
    }

    // cover.title boleh kosong (fallback otomatis) asal message.text terisi
    const validWithoutCoverTitle = {
      ...greetingLiteDemoContent,
      scenes: {
        ...greetingLiteDemoContent.scenes,
        cover: { title: "" },
      },
    };
    expect(validateTemplateContentStep(validWithoutCoverTitle, "ucapan")).toEqual([]);

    // Lebih dari 4 foto ditolak pada langkah foto
    const tooManyPhotos = {
      ...greetingLiteDemoContent,
      photos: Array.from({ length: 5 }, (_, i) => ({
        assetId: `g-${i}`,
        caption: "",
      })),
    };
    expect(validateTemplateContentStep(tooManyPhotos, "foto").length).toBeGreaterThan(0);
  });
});
