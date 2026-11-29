import {
  birthdayStoryDemoContent,
  birthdayStoryDemoPhotoUrls,
} from "./demo";
import {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
} from "./schema";
import { FinaleScene } from "./scenes/FinaleScene";
import { IntroScene } from "./scenes/IntroScene";
import { LetterScene } from "./scenes/LetterScene";
import { QuizScene } from "./scenes/QuizScene";
import type { TemplateDefinition } from "@/templates/types";

export {
  UnlockScene,
  type UnlockSceneProps,
  type UnlockSubmitResult,
} from "./scenes/UnlockScene";
export {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
} from "./schema";
export {
  birthdayStoryDemoContent,
  birthdayStoryDemoPhotoUrls,
} from "./demo";

/**
 * Definisi template `birthday-story` dengan urutan scene tetap:
 * intro -> quiz (opsional) -> letter (opsional) -> finale.
 */
export const birthdayStoryTemplate: TemplateDefinition<BirthdayStoryContent> = {
  id: "birthday-story",
  name: "Cerita Ulang Tahun",
  description:
    "Rangkaian sapaan pembuka, kuis ringan penuh kenangan, surat pribadi, dan bingkai polaroid penutup.",
  schemaVersion: 1,
  contentSchema: birthdayStoryContentSchema,
  scenes: [
    {
      id: "intro",
      label: "Pembuka",
      isEnabled: () => true,
      component: IntroScene,
    },
    {
      id: "quiz",
      label: "Kuis Kecil",
      isEnabled: (content) =>
        content.scenes.quiz.enabled && content.scenes.quiz.questions.length > 0,
      component: QuizScene,
    },
    {
      id: "letter",
      label: "Surat",
      isEnabled: (content) =>
        content.scenes.letter.enabled &&
        content.scenes.letter.paragraphs.length > 0,
      component: LetterScene,
    },
    {
      id: "finale",
      label: "Penutup",
      isEnabled: () => true,
      component: FinaleScene,
    },
  ],
  demoContent: birthdayStoryDemoContent,
  demoPhotoUrls: birthdayStoryDemoPhotoUrls,
};
