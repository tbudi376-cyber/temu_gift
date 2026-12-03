import type { OrderPhotoItem } from "@/components/order/PhotoUploader";
import type { GiftMusicConfig, OrderStatus } from "@/lib/api/types";
import type { AnyGiftContent, RegisteredTemplate } from "@/templates";
import {
  MAX_ANNIVERSARY_PHOTOS,
  MAX_ANNIVERSARY_TIMELINE_ITEMS,
  MIN_ANNIVERSARY_TIMELINE_ITEMS,
  type AnniversaryContent,
  type AnniversaryTimelineItem,
} from "@/templates/anniversary/schema";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import {
  GREETING_OCCASIONS,
  MAX_GREETING_LITE_PHOTOS,
  type GreetingLiteContent,
  type GreetingOccasion,
} from "@/templates/greeting-lite/schema";
import { MAX_LETTER_TOTAL_CHARS } from "@/templates/shared-schema";
import type { TemplateId } from "@/templates/types";

export interface StepValidationIssue {
  stepId: string;
  message: string;
}

const MAX_INTRO_LINES = 4;
const MAX_INTRO_LINE_CHARS = 60;
const MAX_QUIZ_QUESTIONS = 5;
const MIN_QUIZ_OPTIONS = 2;
const MAX_QUIZ_OPTIONS = 4;
const MAX_QUIZ_QUESTION_CHARS = 120;
const MAX_QUIZ_OPTION_CHARS = 60;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_SIGNATURE_CHARS = 60;
const DEFAULT_FINALE_HEADLINE = "Selamat Ulang Tahun!";

const DEFAULT_ANNIVERSARY_LOADING_TEXT = "Membuka lembar kenangan kita...";
const DEFAULT_ANNIVERSARY_HERO_CTA = "Telusuri Cerita";
const DEFAULT_ANNIVERSARY_YES_LABEL = "Mau banget!";
const DEFAULT_ANNIVERSARY_NO_LABEL = "Nanti dulu";

const GREETING_OCCASION_SET = new Set<string>(GREETING_OCCASIONS);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function isBirthdayStoryContent(
  content: AnyGiftContent,
): content is BirthdayStoryContent {
  return content.meta.templateId === "birthday-story";
}

export function isAnniversaryContent(
  content: AnyGiftContent,
): content is AnniversaryContent {
  return content.meta.templateId === "anniversary";
}

export function isGreetingLiteContent(
  content: AnyGiftContent,
): content is GreetingLiteContent {
  return content.meta.templateId === "greeting-lite";
}

export function createEmptyQuizQuestion() {
  return {
    q: "",
    options: ["", ""],
    correctIndex: 0,
  };
}

export function createEmptyTimelineItem(): AnniversaryTimelineItem {
  return {
    date: "",
    title: "",
    text: "",
    photoIndex: null,
  };
}

export function toTemplateMusic(
  config: GiftMusicConfig,
): AnyGiftContent["music"] {
  if (config.mode === "library") {
    return {
      mode: "library",
      trackId: typeof config.trackId === "string" ? config.trackId : "",
    };
  }
  if (config.mode === "embed") {
    return {
      mode: "embed",
      embedUrl: typeof config.embedUrl === "string" ? config.embedUrl : "",
    };
  }
  return { mode: "none" };
}

export function toGiftMusicConfig(
  music: AnyGiftContent["music"],
): GiftMusicConfig {
  if (music.mode === "library") {
    return { mode: "library", trackId: music.trackId };
  }
  if (music.mode === "embed") {
    return { mode: "embed", embedUrl: music.embedUrl };
  }
  return { mode: "none" };
}

function normalizePhotos(
  rawObj: Record<string, unknown>,
  initialPhotos: OrderPhotoItem[],
  maxPhotos: number,
): OrderPhotoItem[] {
  const sourcePhotos =
    initialPhotos.length > 0
      ? initialPhotos
      : Array.isArray(rawObj.photos)
        ? rawObj.photos
        : [];
  return sourcePhotos
    .filter(
      (item): item is OrderPhotoItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as OrderPhotoItem).assetId === "string" &&
        (item as OrderPhotoItem).assetId.trim().length > 0,
    )
    .slice(0, maxPhotos)
    .map((item) => ({
      assetId: item.assetId,
      caption: typeof item.caption === "string" ? item.caption : "",
    }));
}

function normalizeBirthdayStoryInitial(
  rawObj: Record<string, unknown>,
  rawScenes: Record<string, unknown>,
  photos: OrderPhotoItem[],
  orderStatus: OrderStatus,
): BirthdayStoryContent {
  const rawRecipient = isPlainObject(rawObj.recipient) ? rawObj.recipient : {};
  const rawSender = isPlainObject(rawObj.sender) ? rawObj.sender : {};
  const rawIntro = isPlainObject(rawScenes.intro) ? rawScenes.intro : {};
  const rawQuiz = isPlainObject(rawScenes.quiz) ? rawScenes.quiz : {};
  const rawLetter = isPlainObject(rawScenes.letter) ? rawScenes.letter : {};
  const rawFinale = isPlainObject(rawScenes.finale) ? rawScenes.finale : {};

  const rawIntroLines = Array.isArray(rawIntro.lines)
    ? rawIntro.lines
        .filter((line): line is string => typeof line === "string")
        .slice(0, MAX_INTRO_LINES)
    : [];
  const introLines = rawIntroLines.length > 0 ? rawIntroLines : [""];

  const quizEnabled = Boolean(rawQuiz.enabled);
  const rawQuestions = Array.isArray(rawQuiz.questions)
    ? rawQuiz.questions.slice(0, MAX_QUIZ_QUESTIONS).map((item) => {
        const qObj = isPlainObject(item) ? item : {};
        const rawOptions = Array.isArray(qObj.options)
          ? qObj.options
              .filter((opt): opt is string => typeof opt === "string")
              .slice(0, MAX_QUIZ_OPTIONS)
          : [];
        const options =
          rawOptions.length >= MIN_QUIZ_OPTIONS
            ? rawOptions
            : [
                ...rawOptions,
                ...Array(MIN_QUIZ_OPTIONS - rawOptions.length).fill(""),
              ];
        const rawCorrect =
          typeof qObj.correctIndex === "number" &&
          Number.isInteger(qObj.correctIndex)
            ? qObj.correctIndex
            : 0;
        const correctIndex = Math.min(
          Math.max(0, rawCorrect),
          options.length - 1,
        );
        return {
          q: asString(qObj.q),
          options,
          correctIndex,
        };
      })
    : [];
  const quizQuestions =
    quizEnabled && rawQuestions.length === 0
      ? [createEmptyQuizQuestion()]
      : rawQuestions;

  const letterEnabled = Boolean(rawLetter.enabled);
  const rawParagraphs = Array.isArray(rawLetter.paragraphs)
    ? rawLetter.paragraphs
        .filter((p): p is string => typeof p === "string")
        .slice(0, MAX_LETTER_PARAGRAPHS)
    : [];
  const letterParagraphs =
    letterEnabled && rawParagraphs.length === 0 ? [""] : rawParagraphs;

  const rawHeadline = asString(rawFinale.headline);
  const headline =
    orderStatus === "draft" && rawHeadline.trim().length === 0
      ? DEFAULT_FINALE_HEADLINE
      : rawHeadline;

  const rawPolaroidIndex =
    typeof rawFinale.polaroidPhotoIndex === "number" &&
    Number.isInteger(rawFinale.polaroidPhotoIndex)
      ? rawFinale.polaroidPhotoIndex
      : 0;
  const polaroidPhotoIndex =
    photos.length === 0
      ? 0
      : Math.min(Math.max(0, rawPolaroidIndex), photos.length - 1);

  return {
    meta: {
      templateId: "birthday-story",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: asString(rawRecipient.name),
      nickname: asString(rawRecipient.nickname),
    },
    sender: {
      name: asString(rawSender.name),
    },
    music: isPlainObject(rawObj.music)
      ? toTemplateMusic(rawObj.music as unknown as GiftMusicConfig)
      : { mode: "none" },
    photos,
    scenes: {
      intro: {
        lines: introLines,
      },
      quiz: {
        enabled: quizEnabled,
        questions: quizQuestions,
      },
      letter: {
        enabled: letterEnabled,
        paragraphs: letterParagraphs,
        signature: asString(rawLetter.signature),
      },
      finale: {
        headline,
        polaroidPhotoIndex,
        polaroidCaption: asString(rawFinale.polaroidCaption),
      },
    },
  };
}

function normalizeAnniversaryInitial(
  rawObj: Record<string, unknown>,
  rawScenes: Record<string, unknown>,
  photos: OrderPhotoItem[],
  orderStatus: OrderStatus,
): AnniversaryContent {
  const rawRecipient = isPlainObject(rawObj.recipient) ? rawObj.recipient : {};
  const rawSender = isPlainObject(rawObj.sender) ? rawObj.sender : {};
  const rawLoading = isPlainObject(rawScenes.loading) ? rawScenes.loading : {};
  const rawHook = isPlainObject(rawScenes.hook) ? rawScenes.hook : {};
  const rawHero = isPlainObject(rawScenes.hero) ? rawScenes.hero : {};
  const rawTimeline = isPlainObject(rawScenes.timeline)
    ? rawScenes.timeline
    : {};
  const rawGallery = isPlainObject(rawScenes.gallery) ? rawScenes.gallery : {};
  const rawLetter = isPlainObject(rawScenes.letter) ? rawScenes.letter : {};
  const rawInteractive = isPlainObject(rawScenes.interactive)
    ? rawScenes.interactive
    : {};
  const rawClosing = isPlainObject(rawScenes.closing) ? rawScenes.closing : {};

  const rawLoadingText = asString(rawLoading.text);
  const loadingText =
    orderStatus === "draft" && rawLoadingText.trim().length === 0
      ? DEFAULT_ANNIVERSARY_LOADING_TEXT
      : rawLoadingText;

  const rawHeroCta = asString(rawHero.cta);
  const heroCta =
    orderStatus === "draft" && rawHeroCta.trim().length === 0
      ? DEFAULT_ANNIVERSARY_HERO_CTA
      : rawHeroCta;

  const mappedTimelineItems: AnniversaryTimelineItem[] = Array.isArray(
    rawTimeline.items,
  )
    ? rawTimeline.items
        .slice(0, MAX_ANNIVERSARY_TIMELINE_ITEMS)
        .map((item) => {
          const itemObj = isPlainObject(item) ? item : {};
          const rawIdx = itemObj.photoIndex;
          const validPhotoIndex =
            typeof rawIdx === "number" &&
            Number.isInteger(rawIdx) &&
            rawIdx >= 0 &&
            rawIdx < photos.length
              ? rawIdx
              : null;
          return {
            date: asString(itemObj.date),
            title: asString(itemObj.title),
            text: asString(itemObj.text),
            photoIndex: validPhotoIndex,
          };
        })
    : [];

  while (mappedTimelineItems.length < MIN_ANNIVERSARY_TIMELINE_ITEMS) {
    mappedTimelineItems.push(createEmptyTimelineItem());
  }

  return {
    meta: {
      templateId: "anniversary",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: asString(rawRecipient.name),
      nickname: asString(rawRecipient.nickname),
    },
    sender: {
      name: asString(rawSender.name),
    },
    music: isPlainObject(rawObj.music)
      ? toTemplateMusic(rawObj.music as unknown as GiftMusicConfig)
      : { mode: "none" },
    photos,
    scenes: {
      loading: {
        text: loadingText,
      },
      hook: {
        text: asString(rawHook.text),
        nickname: asString(rawHook.nickname),
      },
      hero: {
        title: asString(rawHero.title),
        subtitle: asString(rawHero.subtitle),
        cta: heroCta,
      },
      timeline: {
        items: mappedTimelineItems,
      },
      gallery: {
        enabled:
          typeof rawGallery.enabled === "boolean" ? rawGallery.enabled : true,
        captionsFromPhotos:
          typeof rawGallery.captionsFromPhotos === "boolean"
            ? rawGallery.captionsFromPhotos
            : true,
      },
      letter: {
        enabled: Boolean(rawLetter.enabled),
        text: asString(rawLetter.text),
      },
      interactive: {
        enabled: Boolean(rawInteractive.enabled),
        question: asString(rawInteractive.question),
        yesLabel:
          typeof rawInteractive.yesLabel === "string"
            ? rawInteractive.yesLabel
            : DEFAULT_ANNIVERSARY_YES_LABEL,
        noLabel:
          typeof rawInteractive.noLabel === "string"
            ? rawInteractive.noLabel
            : DEFAULT_ANNIVERSARY_NO_LABEL,
        afterYes: asString(rawInteractive.afterYes),
      },
      closing: {
        headline: asString(rawClosing.headline),
        date: asString(rawClosing.date),
        message: asString(rawClosing.message),
      },
    },
  };
}

function normalizeGreetingLiteInitial(
  rawObj: Record<string, unknown>,
  rawScenes: Record<string, unknown>,
  photos: OrderPhotoItem[],
): GreetingLiteContent {
  const rawRecipient = isPlainObject(rawObj.recipient) ? rawObj.recipient : {};
  const rawSender = isPlainObject(rawObj.sender) ? rawObj.sender : {};
  const rawCover = isPlainObject(rawScenes.cover) ? rawScenes.cover : {};
  const rawMessage = isPlainObject(rawScenes.message) ? rawScenes.message : {};
  const rawPhotosScene = isPlainObject(rawScenes.photos)
    ? rawScenes.photos
    : {};
  const rawClosing = isPlainObject(rawScenes.closing) ? rawScenes.closing : {};

  const occasion: GreetingOccasion =
    typeof rawScenes.occasion === "string" &&
    GREETING_OCCASION_SET.has(rawScenes.occasion)
      ? (rawScenes.occasion as GreetingOccasion)
      : "ulang_tahun";

  return {
    meta: {
      templateId: "greeting-lite",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: asString(rawRecipient.name),
      nickname: asString(rawRecipient.nickname),
    },
    sender: {
      name: asString(rawSender.name),
    },
    music: isPlainObject(rawObj.music)
      ? toTemplateMusic(rawObj.music as unknown as GiftMusicConfig)
      : { mode: "none" },
    photos,
    scenes: {
      occasion,
      cover: {
        title: asString(rawCover.title),
      },
      message: {
        text: asString(rawMessage.text),
      },
      photos: {
        enabled: Boolean(rawPhotosScene.enabled),
      },
      closing: {
        text: asString(rawClosing.text),
        signature: asString(rawClosing.signature),
      },
    },
  };
}

/**
 * Menormalkan konten awal formulir (dari server, cache lokal, atau objek awal kosong)
 * agar selalu aman dipakai sebagai state awal `DynamicForm`.
 */
export function normalizeTemplateInitialContent(
  template: RegisteredTemplate,
  raw: unknown,
  initialPhotos: OrderPhotoItem[],
  orderStatus: OrderStatus,
): AnyGiftContent {
  const rawObj = isPlainObject(raw) ? raw : {};
  const rawScenes = isPlainObject(rawObj.scenes) ? rawObj.scenes : {};
  const photos = normalizePhotos(rawObj, initialPhotos, template.maxPhotos);

  switch (template.id) {
    case "birthday-story":
      return normalizeBirthdayStoryInitial(
        rawObj,
        rawScenes,
        photos,
        orderStatus,
      );
    case "anniversary":
      return normalizeAnniversaryInitial(rawObj, rawScenes, photos, orderStatus);
    case "greeting-lite":
      return normalizeGreetingLiteInitial(rawObj, rawScenes, photos);
  }
}

/**
 * Menyiapkan salinan konten bersih sebelum disimpan/dikirim ke server:
 * mengosongkan detail scene opsional yang dimatikan serta menjaga batas foto & indeks.
 */
export function prepareTemplateContentForPayload(
  content: AnyGiftContent,
): AnyGiftContent {
  if (isBirthdayStoryContent(content)) {
    const safePolaroidIndex =
      content.photos.length === 0
        ? 0
        : Math.min(
            Math.max(0, content.scenes.finale.polaroidPhotoIndex),
            content.photos.length - 1,
          );
    return {
      ...content,
      scenes: {
        intro: {
          lines: content.scenes.intro.lines,
        },
        quiz: {
          enabled: content.scenes.quiz.enabled,
          questions: content.scenes.quiz.enabled
            ? content.scenes.quiz.questions
            : [],
        },
        letter: {
          enabled: content.scenes.letter.enabled,
          paragraphs: content.scenes.letter.enabled
            ? content.scenes.letter.paragraphs
            : [],
          signature: content.scenes.letter.enabled
            ? content.scenes.letter.signature
            : "",
        },
        finale: {
          ...content.scenes.finale,
          polaroidPhotoIndex: safePolaroidIndex,
        },
      },
    };
  }

  if (isAnniversaryContent(content)) {
    const safePhotos = content.photos.slice(0, MAX_ANNIVERSARY_PHOTOS);
    const safeTimelineItems = content.scenes.timeline.items.map((item) => {
      const photoIndex =
        item.photoIndex !== null &&
        Number.isInteger(item.photoIndex) &&
        item.photoIndex >= 0 &&
        item.photoIndex < safePhotos.length
          ? item.photoIndex
          : null;
      return { ...item, photoIndex };
    });

    return {
      ...content,
      photos: safePhotos,
      scenes: {
        ...content.scenes,
        timeline: {
          items: safeTimelineItems,
        },
        letter: content.scenes.letter.enabled
          ? content.scenes.letter
          : { enabled: false, text: "" },
        interactive: content.scenes.interactive.enabled
          ? content.scenes.interactive
          : {
              enabled: false,
              question: "",
              yesLabel: "",
              noLabel: "",
              afterYes: "",
            },
      },
    };
  }

  return {
    ...content,
    photos: content.photos.slice(0, MAX_GREETING_LITE_PHOTOS),
  };
}

/**
 * Menjaga referensi indeks foto (polaroid pada `birthday-story` dan `timeline.items[].photoIndex`
 * pada `anniversary`) agar identik 100% dengan `handleDeletePhoto` di Apps Script.
 */
export function syncContentAfterPhotoChange(
  content: AnyGiftContent,
  nextPhotos: OrderPhotoItem[],
  deletedIndex?: number,
): AnyGiftContent {
  const hasValidDeletedIndex =
    deletedIndex !== undefined &&
    Number.isInteger(deletedIndex) &&
    deletedIndex >= 0;

  if (isBirthdayStoryContent(content)) {
    const currentPolaroid = content.scenes.finale.polaroidPhotoIndex;
    let nextPolaroid = currentPolaroid;
    if (
      nextPhotos.length === 0 ||
      (hasValidDeletedIndex && deletedIndex === currentPolaroid)
    ) {
      nextPolaroid = 0;
    } else if (hasValidDeletedIndex && deletedIndex < currentPolaroid) {
      nextPolaroid = currentPolaroid - 1;
    }
    if (nextPolaroid < 0 || nextPolaroid >= nextPhotos.length) {
      nextPolaroid = 0;
    }

    return {
      ...content,
      photos: nextPhotos,
      scenes: {
        ...content.scenes,
        finale: {
          ...content.scenes.finale,
          polaroidPhotoIndex: nextPolaroid,
        },
      },
    };
  }

  if (isAnniversaryContent(content)) {
    const nextItems = content.scenes.timeline.items.map((item) => {
      if (item.photoIndex === null) {
        return item;
      }
      let nextIdx: number | null = item.photoIndex;
      if (hasValidDeletedIndex && item.photoIndex === deletedIndex) {
        nextIdx = null;
      } else if (hasValidDeletedIndex && item.photoIndex > deletedIndex) {
        nextIdx = item.photoIndex - 1;
      }
      if (
        nextIdx !== null &&
        (nextIdx < 0 || nextIdx >= nextPhotos.length)
      ) {
        nextIdx = null;
      }
      return {
        ...item,
        photoIndex: nextIdx,
      };
    });

    return {
      ...content,
      photos: nextPhotos,
      scenes: {
        ...content.scenes,
        timeline: {
          items: nextItems,
        },
      },
    };
  }

  return {
    ...content,
    photos: nextPhotos.slice(0, MAX_GREETING_LITE_PHOTOS),
  };
}

/**
 * Membaca nilai field bertipe `text` atau `textarea` dari konten template aktif.
 */
export function getTemplateTextField(
  content: AnyGiftContent,
  fieldName: string,
): string {
  switch (fieldName) {
    case "recipient.name":
      return content.recipient.name;
    case "recipient.nickname":
      return content.recipient.nickname;
    case "sender.name":
      return content.sender.name;
  }

  if (isBirthdayStoryContent(content)) {
    switch (fieldName) {
      case "scenes.finale.headline":
        return content.scenes.finale.headline;
      case "scenes.finale.polaroidCaption":
        return content.scenes.finale.polaroidCaption;
      default:
        return "";
    }
  }

  if (isAnniversaryContent(content)) {
    switch (fieldName) {
      case "scenes.loading.text":
        return content.scenes.loading.text;
      case "scenes.hook.text":
        return content.scenes.hook.text;
      case "scenes.hook.nickname":
        return content.scenes.hook.nickname;
      case "scenes.hero.title":
        return content.scenes.hero.title;
      case "scenes.hero.subtitle":
        return content.scenes.hero.subtitle;
      case "scenes.hero.cta":
        return content.scenes.hero.cta;
      case "scenes.closing.headline":
        return content.scenes.closing.headline;
      case "scenes.closing.date":
        return content.scenes.closing.date;
      case "scenes.closing.message":
        return content.scenes.closing.message;
      default:
        return "";
    }
  }

  switch (fieldName) {
    case "scenes.cover.title":
      return content.scenes.cover.title;
    case "scenes.message.text":
      return content.scenes.message.text;
    case "scenes.closing.text":
      return content.scenes.closing.text;
    case "scenes.closing.signature":
      return content.scenes.closing.signature;
    default:
      return "";
  }
}

/**
 * Memperbarui field bertipe `text` atau `textarea` secara imutabel pada konten template aktif.
 */
export function setTemplateTextField(
  content: AnyGiftContent,
  fieldName: string,
  nextValue: string,
): AnyGiftContent {
  switch (fieldName) {
    case "recipient.name":
      return {
        ...content,
        recipient: { ...content.recipient, name: nextValue },
      };
    case "recipient.nickname":
      return {
        ...content,
        recipient: { ...content.recipient, nickname: nextValue },
      };
    case "sender.name":
      return {
        ...content,
        sender: { ...content.sender, name: nextValue },
      };
  }

  if (isBirthdayStoryContent(content)) {
    switch (fieldName) {
      case "scenes.finale.headline":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            finale: { ...content.scenes.finale, headline: nextValue },
          },
        };
      case "scenes.finale.polaroidCaption":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            finale: { ...content.scenes.finale, polaroidCaption: nextValue },
          },
        };
      default:
        return content;
    }
  }

  if (isAnniversaryContent(content)) {
    switch (fieldName) {
      case "scenes.loading.text":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            loading: { ...content.scenes.loading, text: nextValue },
          },
        };
      case "scenes.hook.text":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            hook: { ...content.scenes.hook, text: nextValue },
          },
        };
      case "scenes.hook.nickname":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            hook: { ...content.scenes.hook, nickname: nextValue },
          },
        };
      case "scenes.hero.title":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            hero: { ...content.scenes.hero, title: nextValue },
          },
        };
      case "scenes.hero.subtitle":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            hero: { ...content.scenes.hero, subtitle: nextValue },
          },
        };
      case "scenes.hero.cta":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            hero: { ...content.scenes.hero, cta: nextValue },
          },
        };
      case "scenes.closing.headline":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            closing: { ...content.scenes.closing, headline: nextValue },
          },
        };
      case "scenes.closing.date":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            closing: { ...content.scenes.closing, date: nextValue },
          },
        };
      case "scenes.closing.message":
        return {
          ...content,
          scenes: {
            ...content.scenes,
            closing: { ...content.scenes.closing, message: nextValue },
          },
        };
      default:
        return content;
    }
  }

  switch (fieldName) {
    case "scenes.cover.title":
      return {
        ...content,
        scenes: {
          ...content.scenes,
          cover: { ...content.scenes.cover, title: nextValue },
        },
      };
    case "scenes.message.text":
      return {
        ...content,
        scenes: {
          ...content.scenes,
          message: { ...content.scenes.message, text: nextValue },
        },
      };
    case "scenes.closing.text":
      return {
        ...content,
        scenes: {
          ...content.scenes,
          closing: { ...content.scenes.closing, text: nextValue },
        },
      };
    case "scenes.closing.signature":
      return {
        ...content,
        scenes: {
          ...content.scenes,
          closing: { ...content.scenes.closing, signature: nextValue },
        },
      };
    default:
      return content;
  }
}

/**
 * Memetakan path issue Zod (termasuk path order root maupun content) ke `stepId` formulir template.
 */
export function mapTemplateZodPathToStepId(
  templateId: TemplateId,
  path: PropertyKey[],
): string {
  const first = String(path[0] ?? "");
  const second = String(path[1] ?? "");

  if (first === "recipient" || first === "sender") {
    return "identitas";
  }
  if (
    first === "buyerName" ||
    first === "buyerWhatsapp" ||
    first === "customSlug" ||
    first === "password" ||
    first === "passwordHint" ||
    first === "acceptedTerms"
  ) {
    return "privasi-kirim";
  }

  switch (templateId) {
    case "birthday-story": {
      if (first === "scenes") {
        if (second === "intro" || second === "quiz") {
          return "pembuka-kuis";
        }
        if (second === "letter" || second === "finale") {
          return "surat-penutup";
        }
      }
      if (first === "photos") {
        return "foto";
      }
      if (first === "theme" || first === "music") {
        return "gaya-musik";
      }
      return "identitas";
    }

    case "anniversary": {
      if (first === "scenes") {
        if (second === "loading" || second === "hook" || second === "hero") {
          return "pembuka-hero";
        }
        if (second === "timeline") {
          return "linimasa";
        }
        if (second === "gallery") {
          return "galeri-foto";
        }
        if (second === "letter" || second === "interactive") {
          return "surat-interaktif";
        }
        if (second === "closing") {
          return "penutup-gaya";
        }
      }
      if (first === "photos") {
        return "galeri-foto";
      }
      if (first === "theme" || first === "music") {
        return "penutup-gaya";
      }
      return "identitas";
    }

    case "greeting-lite": {
      if (first === "scenes") {
        if (
          second === "occasion" ||
          second === "cover" ||
          second === "message" ||
          second === "closing"
        ) {
          return "ucapan";
        }
        if (second === "photos") {
          return "foto";
        }
      }
      if (first === "photos") {
        return "foto";
      }
      if (first === "theme" || first === "music") {
        return "gaya-musik";
      }
      return "identitas";
    }
  }
}

export function getLetterTotalChars(paragraphs: string[]): number {
  return paragraphs.reduce((sum, p) => sum + p.trim().length, 0);
}

/**
 * Memvalidasi bagian `content` untuk satu langkah formulir tertentu pada template aktif.
 */
export function validateTemplateContentStep(
  content: AnyGiftContent,
  stepId: string,
): StepValidationIssue[] {
  const issues: StepValidationIssue[] = [];

  if (stepId === "identitas") {
    if (content.recipient.name.trim().length === 0) {
      issues.push({ stepId, message: "Nama penerima tidak boleh kosong." });
    } else if (content.recipient.name.trim().length > 40) {
      issues.push({ stepId, message: "Nama penerima maksimal 40 karakter." });
    }
    if (content.recipient.nickname.trim().length > 30) {
      issues.push({
        stepId,
        message: "Nama panggilan penerima maksimal 30 karakter.",
      });
    }
    if (content.sender.name.trim().length === 0) {
      issues.push({ stepId, message: "Nama pengirim tidak boleh kosong." });
    } else if (content.sender.name.trim().length > 40) {
      issues.push({ stepId, message: "Nama pengirim maksimal 40 karakter." });
    }
    return issues;
  }

  if (isBirthdayStoryContent(content)) {
    if (stepId === "pembuka-kuis") {
      const trimmedLines = content.scenes.intro.lines.map((line) =>
        line.trim(),
      );
      if (
        trimmedLines.length === 0 ||
        !trimmedLines.some((l) => l.length > 0)
      ) {
        issues.push({
          stepId,
          message: "Isi minimal satu baris teks pembuka yang tidak kosong.",
        });
      }
      trimmedLines.forEach((line, idx) => {
        if (line.length > MAX_INTRO_LINE_CHARS) {
          issues.push({
            stepId,
            message: `Baris pembuka ke-${idx + 1} maksimal ${MAX_INTRO_LINE_CHARS} karakter.`,
          });
        }
      });

      if (content.scenes.quiz.enabled) {
        if (content.scenes.quiz.questions.length === 0) {
          issues.push({
            stepId,
            message: "Kuis yang aktif harus memiliki minimal 1 pertanyaan.",
          });
        }
        content.scenes.quiz.questions.forEach((question, qIdx) => {
          if (question.q.trim().length === 0) {
            issues.push({
              stepId,
              message: `Pertanyaan kuis ke-${qIdx + 1} tidak boleh kosong.`,
            });
          } else if (question.q.trim().length > MAX_QUIZ_QUESTION_CHARS) {
            issues.push({
              stepId,
              message: `Pertanyaan kuis ke-${qIdx + 1} maksimal ${MAX_QUIZ_QUESTION_CHARS} karakter.`,
            });
          }
          if (
            question.options.length < MIN_QUIZ_OPTIONS ||
            question.options.length > MAX_QUIZ_OPTIONS
          ) {
            issues.push({
              stepId,
              message: `Pertanyaan kuis ke-${qIdx + 1} harus memiliki 2 sampai 4 opsi jawaban.`,
            });
          }
          question.options.forEach((opt, optIdx) => {
            if (opt.trim().length === 0) {
              issues.push({
                stepId,
                message: `Opsi ${optIdx + 1} pada pertanyaan ke-${qIdx + 1} tidak boleh kosong.`,
              });
            } else if (opt.trim().length > MAX_QUIZ_OPTION_CHARS) {
              issues.push({
                stepId,
                message: `Opsi ${optIdx + 1} pada pertanyaan ke-${qIdx + 1} maksimal ${MAX_QUIZ_OPTION_CHARS} karakter.`,
              });
            }
          });
          if (
            question.correctIndex < 0 ||
            question.correctIndex >= question.options.length
          ) {
            issues.push({
              stepId,
              message: `Pilih jawaban benar untuk pertanyaan ke-${qIdx + 1}.`,
            });
          }
        });
      }
    }

    if (stepId === "surat-penutup") {
      if (content.scenes.letter.enabled) {
        if (content.scenes.letter.paragraphs.length === 0) {
          issues.push({
            stepId,
            message: "Surat yang aktif harus memiliki minimal 1 paragraf.",
          });
        }
        content.scenes.letter.paragraphs.forEach((paragraph, pIdx) => {
          if (paragraph.trim().length === 0) {
            issues.push({
              stepId,
              message: `Paragraf surat ke-${pIdx + 1} tidak boleh kosong.`,
            });
          } else if (paragraph.trim().length > MAX_LETTER_PARAGRAPH_CHARS) {
            issues.push({
              stepId,
              message: `Paragraf surat ke-${pIdx + 1} maksimal ${MAX_LETTER_PARAGRAPH_CHARS} karakter.`,
            });
          }
        });
        const totalLetterChars = getLetterTotalChars(
          content.scenes.letter.paragraphs,
        );
        if (totalLetterChars > MAX_LETTER_TOTAL_CHARS) {
          issues.push({
            stepId,
            message: `Total seluruh paragraf surat maksimal ${MAX_LETTER_TOTAL_CHARS} karakter (saat ini ${totalLetterChars}).`,
          });
        }
        if (
          content.scenes.letter.signature.trim().length >
          MAX_LETTER_SIGNATURE_CHARS
        ) {
          issues.push({
            stepId,
            message: `Tanda tangan surat maksimal ${MAX_LETTER_SIGNATURE_CHARS} karakter.`,
          });
        }
      }

      if (content.scenes.finale.headline.trim().length === 0) {
        issues.push({
          stepId,
          message: "Judul ucapan penutup tidak boleh kosong.",
        });
      } else if (content.scenes.finale.headline.trim().length > 40) {
        issues.push({
          stepId,
          message: "Judul ucapan penutup maksimal 40 karakter.",
        });
      }
      if (content.scenes.finale.polaroidCaption.trim().length > 80) {
        issues.push({
          stepId,
          message: "Keterangan polaroid penutup maksimal 80 karakter.",
        });
      }
    }
    return issues;
  }

  if (isAnniversaryContent(content)) {
    if (stepId === "pembuka-hero") {
      const loadingText = content.scenes.loading.text.trim();
      if (loadingText.length === 0) {
        issues.push({
          stepId,
          message: "Teks layar muat tidak boleh kosong.",
        });
      } else if (loadingText.length > 60) {
        issues.push({
          stepId,
          message: "Teks layar muat maksimal 60 karakter.",
        });
      }

      const hookText = content.scenes.hook.text.trim();
      if (hookText.length === 0) {
        issues.push({
          stepId,
          message: "Kalimat pancingan tidak boleh kosong.",
        });
      } else if (hookText.length > 80) {
        issues.push({
          stepId,
          message: "Kalimat pancingan maksimal 80 karakter.",
        });
      }

      if (content.scenes.hook.nickname.trim().length > 30) {
        issues.push({
          stepId,
          message: "Panggilan khusus di pembuka maksimal 30 karakter.",
        });
      }

      const heroTitle = content.scenes.hero.title.trim();
      if (heroTitle.length === 0) {
        issues.push({
          stepId,
          message: "Judul cerita tidak boleh kosong.",
        });
      } else if (heroTitle.length > 60) {
        issues.push({
          stepId,
          message: "Judul cerita maksimal 60 karakter.",
        });
      }

      if (content.scenes.hero.subtitle.trim().length > 140) {
        issues.push({
          stepId,
          message: "Subjudul pembuka maksimal 140 karakter.",
        });
      }

      const heroCta = content.scenes.hero.cta.trim();
      if (heroCta.length === 0) {
        issues.push({
          stepId,
          message: "Teks tombol mulai tidak boleh kosong.",
        });
      } else if (heroCta.length > 24) {
        issues.push({
          stepId,
          message: "Teks tombol mulai maksimal 24 karakter.",
        });
      }
    }

    if (stepId === "linimasa") {
      const items = content.scenes.timeline.items;
      if (
        items.length < MIN_ANNIVERSARY_TIMELINE_ITEMS ||
        items.length > MAX_ANNIVERSARY_TIMELINE_ITEMS
      ) {
        issues.push({
          stepId,
          message: `Linimasa harus berisi ${MIN_ANNIVERSARY_TIMELINE_ITEMS} sampai ${MAX_ANNIVERSARY_TIMELINE_ITEMS} momen.`,
        });
      }
      items.forEach((item, idx) => {
        const num = idx + 1;
        if (item.date.trim().length > 30) {
          issues.push({
            stepId,
            message: `Tanggal momen linimasa ke-${num} maksimal 30 karakter.`,
          });
        }
        if (item.title.trim().length === 0) {
          issues.push({
            stepId,
            message: `Judul momen linimasa ke-${num} tidak boleh kosong.`,
          });
        } else if (item.title.trim().length > 50) {
          issues.push({
            stepId,
            message: `Judul momen linimasa ke-${num} maksimal 50 karakter.`,
          });
        }
        if (item.text.trim().length === 0) {
          issues.push({
            stepId,
            message: `Cerita momen linimasa ke-${num} tidak boleh kosong.`,
          });
        } else if (item.text.trim().length > 260) {
          issues.push({
            stepId,
            message: `Cerita momen linimasa ke-${num} maksimal 260 karakter.`,
          });
        }
        if (
          item.photoIndex !== null &&
          (!Number.isInteger(item.photoIndex) ||
            item.photoIndex < 0 ||
            item.photoIndex >= content.photos.length)
        ) {
          issues.push({
            stepId,
            message: `Foto untuk momen linimasa ke-${num} tidak tersedia.`,
          });
        }
      });
    }

    if (stepId === "galeri-foto") {
      if (content.photos.length > MAX_ANNIVERSARY_PHOTOS) {
        issues.push({
          stepId,
          message: `Jumlah foto maksimal ${MAX_ANNIVERSARY_PHOTOS} item.`,
        });
      }
    }

    if (stepId === "surat-interaktif") {
      if (content.scenes.letter.enabled) {
        const letterText = content.scenes.letter.text.trim();
        if (letterText.length === 0) {
          issues.push({
            stepId,
            message: "Isi surat tidak boleh kosong.",
          });
        } else if (letterText.length > MAX_LETTER_TOTAL_CHARS) {
          issues.push({
            stepId,
            message: `Isi surat maksimal ${MAX_LETTER_TOTAL_CHARS} karakter.`,
          });
        }
      }

      if (content.scenes.interactive.enabled) {
        const q = content.scenes.interactive.question.trim();
        const yes = content.scenes.interactive.yesLabel.trim();
        const no = content.scenes.interactive.noLabel.trim();
        const afterYes = content.scenes.interactive.afterYes.trim();

        if (q.length === 0) {
          issues.push({
            stepId,
            message: "Pertanyaan interaktif tidak boleh kosong.",
          });
        } else if (q.length > 100) {
          issues.push({
            stepId,
            message: "Pertanyaan interaktif maksimal 100 karakter.",
          });
        }

        if (yes.length === 0) {
          issues.push({
            stepId,
            message: "Label tombol Ya tidak boleh kosong.",
          });
        } else if (yes.length > 24) {
          issues.push({
            stepId,
            message: "Label tombol Ya maksimal 24 karakter.",
          });
        }

        if (no.length === 0) {
          issues.push({
            stepId,
            message: "Label tombol Tidak tidak boleh kosong.",
          });
        } else if (no.length > 24) {
          issues.push({
            stepId,
            message: "Label tombol Tidak maksimal 24 karakter.",
          });
        }

        if (afterYes.length === 0) {
          issues.push({
            stepId,
            message: "Pesan setelah Ya tidak boleh kosong.",
          });
        } else if (afterYes.length > 120) {
          issues.push({
            stepId,
            message: "Pesan setelah Ya maksimal 120 karakter.",
          });
        }
      }
    }

    if (stepId === "penutup-gaya") {
      const headline = content.scenes.closing.headline.trim();
      if (headline.length === 0) {
        issues.push({
          stepId,
          message: "Judul penutup tidak boleh kosong.",
        });
      } else if (headline.length > 50) {
        issues.push({
          stepId,
          message: "Judul penutup maksimal 50 karakter.",
        });
      }
      if (content.scenes.closing.date.trim().length > 30) {
        issues.push({
          stepId,
          message: "Tanggal spesial penutup maksimal 30 karakter.",
        });
      }
      if (content.scenes.closing.message.trim().length > 120) {
        issues.push({
          stepId,
          message: "Pesan penutup maksimal 120 karakter.",
        });
      }
    }
    return issues;
  }

  if (stepId === "ucapan") {
    if (!GREETING_OCCASION_SET.has(content.scenes.occasion)) {
      issues.push({
        stepId,
        message: "Pilih jenis momen ucapan yang valid.",
      });
    }
    if (content.scenes.cover.title.trim().length > 50) {
      issues.push({
        stepId,
        message: "Judul sampul maksimal 50 karakter.",
      });
    }
    const msg = content.scenes.message.text.trim();
    if (msg.length === 0) {
      issues.push({
        stepId,
        message: "Pesan utama tidak boleh kosong.",
      });
    } else if (msg.length > 900) {
      issues.push({
        stepId,
        message: "Pesan utama maksimal 900 karakter.",
      });
    }
    if (content.scenes.closing.text.trim().length > 100) {
      issues.push({
        stepId,
        message: "Kalimat penutup maksimal 100 karakter.",
      });
    }
    if (content.scenes.closing.signature.trim().length > 60) {
      issues.push({
        stepId,
        message: "Tanda tangan penutup maksimal 60 karakter.",
      });
    }
  }

  if (stepId === "foto") {
    if (content.photos.length > MAX_GREETING_LITE_PHOTOS) {
      issues.push({
        stepId,
        message: `Jumlah foto maksimal ${MAX_GREETING_LITE_PHOTOS} item.`,
      });
    }
  }
  return issues;
}
