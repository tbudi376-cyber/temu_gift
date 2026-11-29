import { describe, expect, it } from "vitest";
import {
  TEMPLATE_REGISTRY,
  getAvailableTemplateIds,
  getAvailableTemplates,
  getTemplate,
} from "@/templates";
import { birthdayStoryTemplate } from "@/templates/birthday-story";
import { birthdayStoryDemoContent } from "@/templates/birthday-story/demo";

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
});
