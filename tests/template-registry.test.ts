import { describe, expect, it } from "vitest";
import { validateGiftContent } from "@/apps-script/src/core/gift-validation";
import { validateDraftContent } from "@/apps-script/src/core/order-validation";
import {
  TEMPLATE_REGISTRY,
  getAvailableTemplateIds,
  getAvailableTemplates,
  getTemplate,
} from "@/templates";
import { anniversaryTemplate } from "@/templates/anniversary";
import { anniversaryDemoContent } from "@/templates/anniversary/demo";
import { birthdayStoryTemplate } from "@/templates/birthday-story";
import { birthdayStoryDemoContent } from "@/templates/birthday-story/demo";
import { greetingLiteTemplate } from "@/templates/greeting-lite";
import { greetingLiteDemoContent } from "@/templates/greeting-lite/demo";
import { FORM_FIELD_TYPES } from "@/templates/types";

describe("TEMPLATE_REGISTRY & getTemplate", () => {
  it("mendaftarkan seluruh 3 template resmi secara berurutan", () => {
    expect(Object.keys(TEMPLATE_REGISTRY)).toEqual([
      "birthday-story",
      "anniversary",
      "greeting-lite",
    ]);
    expect(getAvailableTemplateIds()).toEqual([
      "birthday-story",
      "anniversary",
      "greeting-lite",
    ]);
    expect(getAvailableTemplates()).toEqual([
      birthdayStoryTemplate,
      anniversaryTemplate,
      greetingLiteTemplate,
    ]);
  });

  it("mengembalikan definisi template untuk id valid dan null untuk id tidak dikenal atau properti prototipe", () => {
    expect(getTemplate("birthday-story")).toBe(birthdayStoryTemplate);
    expect(getTemplate("anniversary")).toBe(anniversaryTemplate);
    expect(getTemplate("greeting-lite")).toBe(greetingLiteTemplate);
    expect(getTemplate("tidak-dikenal")).toBeNull();
    expect(getTemplate("")).toBeNull();
    expect(getTemplate("__proto__")).toBeNull();
    expect(getTemplate("toString")).toBeNull();
  });
});

describe("Validasi kontrak seluruh 3 template (formSteps, createEmptyContent, demoContent)", () => {
  it("setiap template memiliki maxPhotos yang sesuai (12, 12, 4)", () => {
    expect(birthdayStoryTemplate.maxPhotos).toBe(12);
    expect(anniversaryTemplate.maxPhotos).toBe(12);
    expect(greetingLiteTemplate.maxPhotos).toBe(4);
  });

  it("semua formSteps tiap template unik, berbahasa Indonesia, memiliki tipe field valid, dan privasi-kirim.adminEditable === false", () => {
    const validFieldTypes = new Set<string>(FORM_FIELD_TYPES);

    for (const template of getAvailableTemplates()) {
      const steps = template.formSteps;
      expect(steps.length).toBeGreaterThanOrEqual(5);

      const stepIds = new Set(steps.map((step) => step.id));
      expect(stepIds.size).toBe(steps.length);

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
    }
  });

  it("createEmptyContent tiap template mengembalikan objek awal segar dan lulus validateDraftContent Apps Script", () => {
    for (const template of getAvailableTemplates()) {
      const first = template.createEmptyContent();
      const second = template.createEmptyContent();

      expect(first).not.toBe(second);
      expect(first.meta).toEqual({
        templateId: template.id,
        schemaVersion: 1,
        lang: "id",
      });

      // Mutasi objek pertama tidak boleh memengaruhi objek kedua
      first.photos.push({ assetId: "asset-mutasi", caption: "Tes" });
      expect(second.photos).toEqual([]);

      const draftValidation = validateDraftContent(template.id, second);
      expect(draftValidation.ok).toBe(true);
    }
  });

  it("demoContent tiap template lulus contentSchema frontend DAN validateGiftContent Apps Script", () => {
    for (const template of getAvailableTemplates()) {
      const frontendParsed = template.contentSchema.safeParse(
        template.demoContent,
      );
      expect(frontendParsed.success).toBe(true);

      const backendParsed = validateGiftContent(template.id, template.demoContent);
      expect(backendParsed.ok).toBe(true);

      expect(Object.keys(template.demoPhotoUrls).length).toBeGreaterThan(0);
    }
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
    const introScene = birthdayStoryTemplate.scenes.find((s) => s.id === "intro");
    const quizScene = birthdayStoryTemplate.scenes.find((s) => s.id === "quiz");
    const letterScene = birthdayStoryTemplate.scenes.find((s) => s.id === "letter");
    const finaleScene = birthdayStoryTemplate.scenes.find((s) => s.id === "finale");

    expect(introScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(quizScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(letterScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);
    expect(finaleScene?.isEnabled(birthdayStoryDemoContent)).toBe(true);

    expect(
      quizScene?.isEnabled({
        ...birthdayStoryDemoContent,
        scenes: {
          ...birthdayStoryDemoContent.scenes,
          quiz: { ...birthdayStoryDemoContent.scenes.quiz, enabled: false },
        },
      }),
    ).toBe(false);

    expect(
      quizScene?.isEnabled({
        ...birthdayStoryDemoContent,
        scenes: {
          ...birthdayStoryDemoContent.scenes,
          quiz: { enabled: true, questions: [] },
        },
      }),
    ).toBe(false);

    expect(
      letterScene?.isEnabled({
        ...birthdayStoryDemoContent,
        scenes: {
          ...birthdayStoryDemoContent.scenes,
          letter: { ...birthdayStoryDemoContent.scenes.letter, enabled: false },
        },
      }),
    ).toBe(false);

    expect(
      letterScene?.isEnabled({
        ...birthdayStoryDemoContent,
        scenes: {
          ...birthdayStoryDemoContent.scenes,
          letter: { enabled: true, paragraphs: [], signature: "" },
        },
      }),
    ).toBe(false);
  });
});

describe("anniversaryTemplate", () => {
  it("memiliki urutan 9 scene tetap dan mengevaluasi isEnabled secara akurat", () => {
    expect(anniversaryTemplate.presentation).toBe("scroll");
    expect(anniversaryTemplate.scenes.map((s) => s.id)).toEqual([
      "loading",
      "hook",
      "hero",
      "timeline",
      "gallery",
      "letter",
      "interactive",
      "preClosing",
      "closing",
    ]);

    const findScene = (id: string) =>
      anniversaryTemplate.scenes.find((s) => s.id === id);

    expect(findScene("timeline")?.isEnabled(anniversaryDemoContent)).toBe(true);
    expect(
      findScene("timeline")?.isEnabled({
        ...anniversaryDemoContent,
        scenes: {
          ...anniversaryDemoContent.scenes,
          timeline: { items: anniversaryDemoContent.scenes.timeline.items.slice(0, 2) },
        },
      }),
    ).toBe(false);

    expect(findScene("gallery")?.isEnabled(anniversaryDemoContent)).toBe(true);
    expect(
      findScene("gallery")?.isEnabled({
        ...anniversaryDemoContent,
        photos: [],
      }),
    ).toBe(false);
    expect(
      findScene("gallery")?.isEnabled({
        ...anniversaryDemoContent,
        scenes: {
          ...anniversaryDemoContent.scenes,
          gallery: { enabled: false, captionsFromPhotos: true },
        },
      }),
    ).toBe(false);

    expect(findScene("letter")?.isEnabled(anniversaryDemoContent)).toBe(true);
    expect(
      findScene("letter")?.isEnabled({
        ...anniversaryDemoContent,
        scenes: {
          ...anniversaryDemoContent.scenes,
          letter: { enabled: true, text: "   " },
        },
      }),
    ).toBe(false);

    expect(findScene("interactive")?.isEnabled(anniversaryDemoContent)).toBe(true);
    expect(findScene("preClosing")?.isEnabled(anniversaryDemoContent)).toBe(true);
    expect(
      findScene("interactive")?.isEnabled({
        ...anniversaryDemoContent,
        scenes: {
          ...anniversaryDemoContent.scenes,
          interactive: { ...anniversaryDemoContent.scenes.interactive, enabled: false },
        },
      }),
    ).toBe(false);
    expect(
      findScene("preClosing")?.isEnabled({
        ...anniversaryDemoContent,
        scenes: {
          ...anniversaryDemoContent.scenes,
          interactive: { ...anniversaryDemoContent.scenes.interactive, enabled: false },
        },
      }),
    ).toBe(false);
  });
});

describe("greetingLiteTemplate", () => {
  it("memiliki urutan 4 scene tetap dan mengevaluasi isEnabled secara akurat", () => {
    expect(greetingLiteTemplate.presentation).toBe("steps");
    expect(greetingLiteTemplate.scenes.map((s) => s.id)).toEqual([
      "cover",
      "message",
      "photos",
      "closing",
    ]);

    const photosScene = greetingLiteTemplate.scenes.find((s) => s.id === "photos");
    expect(photosScene?.isEnabled(greetingLiteDemoContent)).toBe(true);
    expect(
      photosScene?.isEnabled({
        ...greetingLiteDemoContent,
        photos: [],
      }),
    ).toBe(false);
    expect(
      photosScene?.isEnabled({
        ...greetingLiteDemoContent,
        scenes: {
          ...greetingLiteDemoContent.scenes,
          photos: { enabled: false },
        },
      }),
    ).toBe(false);
  });
});
