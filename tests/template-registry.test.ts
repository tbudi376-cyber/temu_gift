import { describe, expect, it } from "vitest";
import {
  TEMPLATE_REGISTRY,
  getAvailableTemplateIds,
  getAvailableTemplates,
  getTemplate,
} from "@/templates";
import { birthdayStoryTemplate } from "@/templates/birthday-story";
import { birthdayStoryDemoContent } from "@/templates/birthday-story/demo";
import { FORM_FIELD_TYPES } from "@/templates/types";
import {
  createDefaultBirthdayStoryDraftContent,
  validateBirthdayStoryDraftContent,
} from "@/apps-script/src/core/order-validation";

describe("TEMPLATE_REGISTRY & getTemplate", () => {
  it("hanya mendaftarkan birthday-story di Fase 1", () => {
    expect(Object.keys(TEMPLATE_REGISTRY)).toEqual(["birthday-story"]);
    expect(getAvailableTemplateIds()).toEqual(["birthday-story"]);
    expect(getAvailableTemplates()).toEqual([birthdayStoryTemplate]);
  });

  it("mengembalikan definisi template untuk id valid dan null untuk id tidak dikenal atau properti prototipe", () => {
    expect(getTemplate("birthday-story")).toBe(birthdayStoryTemplate);
    expect(getTemplate("anniversary")).toBeNull();
    expect(getTemplate("")).toBeNull();
    expect(getTemplate("__proto__")).toBeNull();
    expect(getTemplate("toString")).toBeNull();
  });
});

describe("birthdayStoryTemplate", () => {
  it("memiliki urutan scene tetap: intro, quiz, letter, finale", () => {
    expect(birthdayStoryTemplate.id).toBe("birthday-story");
    expect(birthdayStoryTemplate.schemaVersion).toBe(1);
    expect(birthdayStoryTemplate.scenes.map((scene) => scene.id)).toEqual([
      "intro",
      "quiz",
      "letter",
      "finale",
    ]);
  });

  it("mengevaluasi isEnabled per scene secara akurat", () => {
    const introScene = birthdayStoryTemplate.scenes.find(
      (scene) => scene.id === "intro",
    );
    const quizScene = birthdayStoryTemplate.scenes.find(
      (scene) => scene.id === "quiz",
    );
    const letterScene = birthdayStoryTemplate.scenes.find(
      (scene) => scene.id === "letter",
    );
    const finaleScene = birthdayStoryTemplate.scenes.find(
      (scene) => scene.id === "finale",
    );

    expect(introScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(quizScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(letterScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(finaleScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);

    const quizDisabled = {
      ...birthdayStoryDemoContent,
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        quiz: { ...birthdayStoryDemoContent.scenes.quiz, enabled: false },
      },
    };
    expect(quizScene?.isEnabled(quizDisabled)).toBe(false);

    const quizEmptyQuestions = {
      ...birthdayStoryDemoContent,
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        quiz: { enabled: true, questions: [] },
      },
    };
    expect(quizScene?.isEnabled(quizEmptyQuestions)).toBe(false);

    const letterDisabled = {
      ...birthdayStoryDemoContent,
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        letter: { ...birthdayStoryDemoContent.scenes.letter, enabled: false },
      },
    };
    expect(letterScene?.isEnabled(letterDisabled)).toBe(false);

    const letterEmptyParagraphs = {
      ...birthdayStoryDemoContent,
      scenes: {
        ...birthdayStoryDemoContent.scenes,
        letter: { enabled: true, paragraphs: [], signature: "" },
      },
    };
    expect(letterScene?.isEnabled(letterEmptyParagraphs)).toBe(false);
  });

  it("memvalidasi demoContent dengan contentSchema dan menyertakan demoPhotoUrls", () => {
    const parsed = birthdayStoryTemplate.contentSchema.safeParse(
      birthdayStoryTemplate.demoContent,
    );
    expect(parsed.success).toBe(true);
    expect(Object.keys(birthdayStoryTemplate.demoPhotoUrls).length).toBeGreaterThan(0);
  });

  it("menetapkan maxPhotos sebesar 12", () => {
    expect(birthdayStoryTemplate.maxPhotos).toBe(12);
  });

  it("memiliki 6 formSteps dengan id unik, teks Bahasa Indonesia, dan field valid", () => {
    const steps = birthdayStoryTemplate.formSteps;
    expect(steps).toHaveLength(6);
    expect(steps.map((step) => step.id)).toEqual([
      "identitas",
      "pembuka-kuis",
      "surat-penutup",
      "foto",
      "gaya-musik",
      "privasi-kirim",
    ]);

    const stepIds = new Set(steps.map((step) => step.id));
    expect(stepIds.size).toBe(steps.length);

    const validFieldTypes = new Set<string>(FORM_FIELD_TYPES);
    const fieldIds = new Set<string>();

    for (const step of steps) {
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.description.trim().length).toBeGreaterThan(0);
      expect(step.fields.length).toBeGreaterThan(0);

      for (const field of step.fields) {
        expect(field.id.trim().length).toBeGreaterThan(0);
        expect(field.name.trim().length).toBeGreaterThan(0);
        expect(field.label.trim().length).toBeGreaterThan(0);
        expect(validFieldTypes.has(field.type)).toBe(true);
        expect(fieldIds.has(field.id)).toBe(false);
        fieldIds.add(field.id);
      }
    }

    const privacyStep = steps.find((step) => step.id === "privasi-kirim");
    expect(privacyStep?.adminEditable).toBe(false);
  });

  it("createEmptyContent mengembalikan objek awal segar yang aman untuk inisialisasi wizard", () => {
    const first = birthdayStoryTemplate.createEmptyContent();
    const second = birthdayStoryTemplate.createEmptyContent();

    expect(first).not.toBe(second);
    expect(first.meta).toEqual({
      templateId: "birthday-story",
      schemaVersion: 1,
      lang: "id",
    });
    expect(first.recipient).toEqual({ name: "", nickname: "" });
    expect(first.sender).toEqual({ name: "" });
    expect(first.music).toEqual({ mode: "none" });
    expect(first.photos).toEqual([]);
    expect(first.scenes).toEqual({
      intro: { lines: [""] },
      quiz: {
        enabled: true,
        questions: [{ q: "", options: ["", ""], correctIndex: 0 }],
      },
      letter: {
        enabled: true,
        paragraphs: [""],
        signature: "",
      },
      finale: {
        headline: "Selamat Ulang Tahun!",
        polaroidPhotoIndex: 0,
        polaroidCaption: "",
      },
    });

    // Pastikan tidak ada shared reference pada nested arrays/objects
    first.photos.push({ assetId: "asset-1", caption: "Tes" });
    first.scenes.intro.lines.push("Baris tambahan");
    first.scenes.quiz.questions[0].options.push("Opsi 3");
    first.scenes.letter.paragraphs[0] = "Isi";

    expect(second.photos).toEqual([]);
    expect(second.scenes.intro.lines).toEqual([""]);
    expect(second.scenes.quiz.questions[0].options).toEqual(["", ""]);
    expect(second.scenes.letter.paragraphs).toEqual([""]);

    const backendDefault = createDefaultBirthdayStoryDraftContent();
    expect(Object.keys(second).sort()).toEqual(
      Object.keys(backendDefault).sort(),
    );
    expect(Object.keys(second.scenes).sort()).toEqual(
      Object.keys(backendDefault.scenes).sort(),
    );
    expect(validateBirthdayStoryDraftContent(second).ok).toBe(true);
  });
});
