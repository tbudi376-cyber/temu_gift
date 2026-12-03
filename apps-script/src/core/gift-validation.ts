import { validateAndNormalizeEmbedUrl } from "./embed";

export const THEME_PRESET_IDS = [
  "rose",
  "midnight-gold",
  "sage",
  "sunset",
  "ocean",
] as const;

export type ThemePresetId = (typeof THEME_PRESET_IDS)[number];

export const MOTION_STYLES = ["calm", "playful", "cinematic"] as const;

export type MotionStyle = (typeof MOTION_STYLES)[number];

export interface GiftThemeConfig {
  presetId: ThemePresetId;
  motion: MotionStyle;
}

export interface BirthdayStoryMeta {
  templateId: "birthday-story";
  schemaVersion: 1;
  lang: "id";
}

export interface BirthdayStoryRecipient {
  name: string;
  nickname: string;
}

export interface BirthdayStorySender {
  name: string;
}

export interface BirthdayStoryMusic {
  mode: "library" | "embed" | "none";
  trackId?: string;
  embedUrl?: string;
}

export interface BirthdayStoryPhoto {
  assetId: string;
  caption: string;
}

export interface BirthdayStoryQuizQuestion {
  q: string;
  options: string[];
  correctIndex: number;
}

export interface BirthdayStoryScenes {
  intro: {
    lines: string[];
  };
  quiz: {
    enabled: boolean;
    questions: BirthdayStoryQuizQuestion[];
  };
  letter: {
    enabled: boolean;
    paragraphs: string[];
    signature: string;
  };
  finale: {
    headline: string;
    polaroidPhotoIndex: number;
    polaroidCaption: string;
  };
}

export interface BirthdayStoryGiftContent {
  meta: BirthdayStoryMeta;
  recipient: BirthdayStoryRecipient;
  sender: BirthdayStorySender;
  music: BirthdayStoryMusic;
  photos: BirthdayStoryPhoto[];
  scenes: BirthdayStoryScenes;
}

export const MAX_CONTENT_JSON_CHARS = 50_000;

export const MAX_BIRTHDAY_STORY_PHOTOS = 12;
export const MAX_ANNIVERSARY_PHOTOS = 12;
export const MAX_GREETING_LITE_PHOTOS = 4;

export const GREETING_OCCASIONS = [
  "ulang_tahun",
  "anniversary",
  "terima_kasih",
  "selamat",
  "maaf",
  "semangat",
  "custom",
] as const;

export type GreetingOccasion = (typeof GREETING_OCCASIONS)[number];

export const OCCASION_DEFAULT_TITLES: Readonly<Record<GreetingOccasion, string>> = {
  ulang_tahun: "Selamat Ulang Tahun!",
  anniversary: "Selamat Hari Jadi!",
  terima_kasih: "Terima Kasih Banyak",
  selamat: "Selamat & Sukses Selalu!",
  maaf: "Maaf dari Hati",
  semangat: "Tetap Semangat!",
  custom: "Ucapan Spesial Untukmu",
};

const MAX_INTRO_LINES = 4;
const MAX_QUIZ_QUESTIONS = 5;
const MIN_QUIZ_OPTIONS = 2;
const MAX_QUIZ_OPTIONS = 4;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_TOTAL_CHARS = 1500;
const MIN_ANNIVERSARY_TIMELINE_ITEMS = 3;
const MAX_ANNIVERSARY_TIMELINE_ITEMS = 8;

export interface AnniversaryTimelineItem {
  date: string;
  title: string;
  text: string;
  photoIndex: number | null;
}

export interface AnniversaryScenes {
  loading: {
    text: string;
  };
  hook: {
    text: string;
    nickname: string;
  };
  hero: {
    title: string;
    subtitle: string;
    cta: string;
  };
  timeline: {
    items: AnniversaryTimelineItem[];
  };
  gallery: {
    enabled: boolean;
    captionsFromPhotos: boolean;
  };
  letter: {
    enabled: boolean;
    text: string;
  };
  interactive: {
    enabled: boolean;
    question: string;
    yesLabel: string;
    noLabel: string;
    afterYes: string;
  };
  closing: {
    headline: string;
    date: string;
    message: string;
  };
}

export interface AnniversaryGiftContent {
  meta: {
    templateId: "anniversary";
    schemaVersion: 1;
    lang: "id";
  };
  recipient: BirthdayStoryRecipient;
  sender: BirthdayStorySender;
  music: BirthdayStoryMusic;
  photos: BirthdayStoryPhoto[];
  scenes: AnniversaryScenes;
}

export interface GreetingLiteScenes {
  occasion: GreetingOccasion;
  cover: {
    title: string;
  };
  message: {
    text: string;
  };
  photos: {
    enabled: boolean;
  };
  closing: {
    text: string;
    signature: string;
  };
}

export interface GreetingLiteGiftContent {
  meta: {
    templateId: "greeting-lite";
    schemaVersion: 1;
    lang: "id";
  };
  recipient: BirthdayStoryRecipient;
  sender: BirthdayStorySender;
  music: BirthdayStoryMusic;
  photos: BirthdayStoryPhoto[];
  scenes: GreetingLiteScenes;
}

export type AnyGiftContent =
  | BirthdayStoryGiftContent
  | AnniversaryGiftContent
  | GreetingLiteGiftContent;

export type ThemeValidationResult =
  | { ok: true; value: GiftThemeConfig }
  | { ok: false; errors: string[] };

export type BirthdayStoryValidationResult =
  | { ok: true; value: BirthdayStoryGiftContent }
  | { ok: false; errors: string[] };

export type AnniversaryValidationResult =
  | { ok: true; value: AnniversaryGiftContent }
  | { ok: false; errors: string[] };

export type GreetingLiteValidationResult =
  | { ok: true; value: GreetingLiteGiftContent }
  | { ok: false; errors: string[] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateStringField(
  rawValue: unknown,
  opts: {
    label: string;
    min: number;
    max: number;
    allowUndefined?: boolean;
  },
  errors: string[],
): string {
  if (rawValue === undefined && opts.allowUndefined) {
    return "";
  }
  if (typeof rawValue !== "string") {
    errors.push(`${opts.label} harus berupa teks.`);
    return "";
  }
  const trimmed = rawValue.trim();
  if (opts.min > 0 && trimmed.length < opts.min) {
    errors.push(
      opts.min === 1
        ? `${opts.label} tidak boleh kosong.`
        : `${opts.label} minimal ${opts.min} karakter.`,
    );
  }
  if (trimmed.length > opts.max) {
    errors.push(`${opts.label} maksimal ${opts.max} karakter.`);
  }
  return trimmed;
}

export function validateThemeConfig(raw: unknown): ThemeValidationResult {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konfigurasi tema harus berupa objek JSON."],
    };
  }

  const errors: string[] = [];

  const presetId = raw.presetId;
  if (
    typeof presetId !== "string" ||
    !(THEME_PRESET_IDS as readonly string[]).includes(presetId)
  ) {
    errors.push(
      `Preset tema tidak valid. Pilih salah satu dari: ${THEME_PRESET_IDS.join(", ")}.`,
    );
  }

  const motion = raw.motion;
  if (
    typeof motion !== "string" ||
    !(MOTION_STYLES as readonly string[]).includes(motion)
  ) {
    errors.push(
      `Gaya gerak tidak valid. Pilih salah satu dari: ${MOTION_STYLES.join(", ")}.`,
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      presetId: presetId as ThemePresetId,
      motion: motion as MotionStyle,
    },
  };
}

function validateMetaForTemplate<T extends string>(
  rawMeta: unknown,
  expectedTemplateId: T,
  errors: string[],
): { templateId: T; schemaVersion: 1; lang: "id" } {
  if (!isPlainObject(rawMeta)) {
    errors.push("Bagian meta harus berupa objek.");
    return { templateId: expectedTemplateId, schemaVersion: 1, lang: "id" };
  }

  if (rawMeta.templateId !== expectedTemplateId) {
    errors.push(`meta.templateId harus bernilai "${expectedTemplateId}".`);
  }
  if (rawMeta.schemaVersion !== 1) {
    errors.push("meta.schemaVersion harus bernilai 1.");
  }
  if (rawMeta.lang !== "id") {
    errors.push('meta.lang harus bernilai "id".');
  }

  return { templateId: expectedTemplateId, schemaVersion: 1, lang: "id" };
}

function validateRecipient(
  rawRecipient: unknown,
  errors: string[],
): BirthdayStoryRecipient {
  if (!isPlainObject(rawRecipient)) {
    errors.push("Bagian recipient harus berupa objek.");
    return { name: "", nickname: "" };
  }
  return {
    name: validateStringField(
      rawRecipient.name,
      { label: "Nama penerima (recipient.name)", min: 1, max: 40 },
      errors,
    ),
    nickname: validateStringField(
      rawRecipient.nickname,
      {
        label: "Nama panggilan penerima (recipient.nickname)",
        min: 0,
        max: 30,
        allowUndefined: true,
      },
      errors,
    ),
  };
}

function validateSender(
  rawSender: unknown,
  errors: string[],
): BirthdayStorySender {
  if (!isPlainObject(rawSender)) {
    errors.push("Bagian sender harus berupa objek.");
    return { name: "" };
  }
  return {
    name: validateStringField(
      rawSender.name,
      { label: "Nama pengirim (sender.name)", min: 1, max: 40 },
      errors,
    ),
  };
}

function checkSerializedSizeWithinLimit(raw: unknown): string | null {
  try {
    if (JSON.stringify(raw).length > MAX_CONTENT_JSON_CHARS) {
      return "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.";
    }
    return null;
  } catch {
    return "Konten gift tidak dapat diserialisasi menjadi JSON yang valid.";
  }
}

function validateMusic(
  rawMusic: unknown,
  errors: string[],
): BirthdayStoryMusic {
  if (!isPlainObject(rawMusic)) {
    errors.push("Bagian music harus berupa objek.");
    return { mode: "none" };
  }

  const mode = rawMusic.mode;
  if (mode === "library") {
    const trackId = validateStringField(
      rawMusic.trackId,
      { label: "ID lagu library (music.trackId)", min: 1, max: 60 },
      errors,
    );
    return { mode: "library", trackId };
  }

  if (mode === "embed") {
    if (typeof rawMusic.embedUrl !== "string" || rawMusic.embedUrl.trim().length === 0) {
      errors.push("URL embed musik tidak boleh kosong.");
      return { mode: "embed", embedUrl: "" };
    }
    const embedResult = validateAndNormalizeEmbedUrl(rawMusic.embedUrl);
    if (!embedResult.ok) {
      errors.push(embedResult.error);
      return { mode: "embed", embedUrl: "" };
    }
    return { mode: "embed", embedUrl: embedResult.embedUrl };
  }

  if (mode === "none") {
    return { mode: "none" };
  }

  errors.push('Mode musik harus salah satu dari "library", "embed", atau "none".');
  return { mode: "none" };
}

function validatePhotosWithLimit(
  rawPhotos: unknown,
  maxPhotos: number,
  allowedAssetIds: ReadonlySet<string> | undefined,
  errors: string[],
): BirthdayStoryPhoto[] | null {
  if (!Array.isArray(rawPhotos)) {
    errors.push("Bagian photos harus berupa daftar (array).");
    return null;
  }

  if (rawPhotos.length > maxPhotos) {
    errors.push(`Jumlah foto maksimal ${maxPhotos} item.`);
  }

  const normalized: BirthdayStoryPhoto[] = [];
  for (let i = 0; i < rawPhotos.length; i += 1) {
    const item = rawPhotos[i];
    const indexLabel = `Foto ke-${i + 1}`;
    if (!isPlainObject(item)) {
      errors.push(`${indexLabel} harus berupa objek.`);
      continue;
    }

    const assetId = validateStringField(
      item.assetId,
      { label: `assetId ${indexLabel}`, min: 1, max: 80 },
      errors,
    );
    if (allowedAssetIds && assetId.length > 0 && !allowedAssetIds.has(assetId)) {
      errors.push(`${indexLabel} (${assetId}) tidak terdaftar pada order ini.`);
    }

    const caption = validateStringField(
      item.caption,
      { label: `Keterangan ${indexLabel}`, min: 0, max: 80, allowUndefined: true },
      errors,
    );

    normalized.push({ assetId, caption });
  }

  return normalized;
}

function validateIntroScene(
  rawIntro: unknown,
  errors: string[],
): { lines: string[] } {
  if (!isPlainObject(rawIntro)) {
    errors.push("scenes.intro harus berupa objek.");
    return { lines: [] };
  }

  if (!Array.isArray(rawIntro.lines)) {
    errors.push("scenes.intro.lines harus berupa daftar (array).");
    return { lines: [] };
  }

  if (rawIntro.lines.length < 1 || rawIntro.lines.length > MAX_INTRO_LINES) {
    errors.push(`scenes.intro.lines harus berisi 1 sampai ${MAX_INTRO_LINES} baris.`);
  }

  const lines: string[] = [];
  let hasNonEmptyLine = false;
  let allStrings = true;

  for (let i = 0; i < rawIntro.lines.length; i += 1) {
    const rawLine = rawIntro.lines[i];
    if (typeof rawLine !== "string") {
      errors.push(`Baris intro ke-${i + 1} harus berupa teks.`);
      allStrings = false;
      continue;
    }
    const trimmed = rawLine.trim();
    if (trimmed.length > 60) {
      errors.push(`Baris intro ke-${i + 1} maksimal 60 karakter.`);
    }
    if (trimmed.length > 0) {
      hasNonEmptyLine = true;
    }
    lines.push(trimmed);
  }

  if (rawIntro.lines.length >= 1 && allStrings && !hasNonEmptyLine) {
    errors.push("scenes.intro.lines harus memiliki minimal satu baris yang tidak kosong.");
  }

  return { lines };
}

function validateQuizScene(
  rawQuiz: unknown,
  errors: string[],
): BirthdayStoryScenes["quiz"] {
  if (!isPlainObject(rawQuiz)) {
    errors.push("scenes.quiz harus berupa objek.");
    return { enabled: false, questions: [] };
  }

  if (typeof rawQuiz.enabled !== "boolean") {
    errors.push("scenes.quiz.enabled harus berupa boolean.");
  }
  const enabled = rawQuiz.enabled === true;

  if (!Array.isArray(rawQuiz.questions)) {
    errors.push("scenes.quiz.questions harus berupa daftar (array).");
    return { enabled, questions: [] };
  }

  if (enabled && rawQuiz.questions.length < 1) {
    errors.push("Kuis yang aktif harus memiliki minimal 1 pertanyaan.");
  }
  if (rawQuiz.questions.length > MAX_QUIZ_QUESTIONS) {
    errors.push(`Jumlah pertanyaan kuis maksimal ${MAX_QUIZ_QUESTIONS}.`);
  }

  const questions: BirthdayStoryQuizQuestion[] = [];
  for (let i = 0; i < rawQuiz.questions.length; i += 1) {
    const rawQuestion = rawQuiz.questions[i];
    const qLabel = `Pertanyaan kuis ke-${i + 1}`;
    if (!isPlainObject(rawQuestion)) {
      errors.push(`${qLabel} harus berupa objek.`);
      continue;
    }

    const q = validateStringField(
      rawQuestion.q,
      { label: `Teks ${qLabel}`, min: 1, max: 120 },
      errors,
    );

    const options: string[] = [];
    if (!Array.isArray(rawQuestion.options)) {
      errors.push(`Opsi ${qLabel} harus berupa daftar (array).`);
    } else {
      if (
        rawQuestion.options.length < MIN_QUIZ_OPTIONS ||
        rawQuestion.options.length > MAX_QUIZ_OPTIONS
      ) {
        errors.push(
          `Opsi ${qLabel} harus berjumlah ${MIN_QUIZ_OPTIONS} sampai ${MAX_QUIZ_OPTIONS} pilihan.`,
        );
      }
      for (let j = 0; j < rawQuestion.options.length; j += 1) {
        const opt = validateStringField(
          rawQuestion.options[j],
          { label: `Opsi ke-${j + 1} pada ${qLabel}`, min: 1, max: 60 },
          errors,
        );
        options.push(opt);
      }
    }

    const rawIndex = rawQuestion.correctIndex;
    let correctIndex = 0;
    if (typeof rawIndex !== "number" || !Number.isInteger(rawIndex)) {
      errors.push(`correctIndex pada ${qLabel} harus berupa bilangan bulat.`);
    } else if (
      rawIndex < 0 ||
      (Array.isArray(rawQuestion.options) && rawIndex >= rawQuestion.options.length)
    ) {
      errors.push(
        `correctIndex pada ${qLabel} berada di luar rentang indeks opsi yang tersedia.`,
      );
    } else {
      correctIndex = rawIndex;
    }

    questions.push({ q, options, correctIndex });
  }

  return { enabled, questions };
}

function validateLetterScene(
  rawLetter: unknown,
  errors: string[],
): BirthdayStoryScenes["letter"] {
  if (!isPlainObject(rawLetter)) {
    errors.push("scenes.letter harus berupa objek.");
    return { enabled: false, paragraphs: [], signature: "" };
  }

  if (typeof rawLetter.enabled !== "boolean") {
    errors.push("scenes.letter.enabled harus berupa boolean.");
  }
  const enabled = rawLetter.enabled === true;

  if (!Array.isArray(rawLetter.paragraphs)) {
    errors.push("scenes.letter.paragraphs harus berupa daftar (array).");
    return { enabled, paragraphs: [], signature: "" };
  }

  if (enabled && rawLetter.paragraphs.length < 1) {
    errors.push("Surat yang aktif harus memiliki minimal 1 paragraf.");
  }
  if (rawLetter.paragraphs.length > MAX_LETTER_PARAGRAPHS) {
    errors.push(`Jumlah paragraf surat maksimal ${MAX_LETTER_PARAGRAPHS}.`);
  }

  const paragraphs: string[] = [];
  let totalChars = 0;
  for (let i = 0; i < rawLetter.paragraphs.length; i += 1) {
    const p = validateStringField(
      rawLetter.paragraphs[i],
      {
        label: `Paragraf surat ke-${i + 1}`,
        min: 1,
        max: MAX_LETTER_PARAGRAPH_CHARS,
      },
      errors,
    );
    totalChars += p.length;
    paragraphs.push(p);
  }

  if (totalChars > MAX_LETTER_TOTAL_CHARS) {
    errors.push(
      `Total karakter seluruh paragraf surat maksimal ${MAX_LETTER_TOTAL_CHARS} karakter.`,
    );
  }

  const signature = validateStringField(
    rawLetter.signature,
    { label: "Tanda tangan surat", min: 0, max: 60, allowUndefined: true },
    errors,
  );

  return { enabled, paragraphs, signature };
}

function validateFinaleScene(
  rawFinale: unknown,
  photoCount: number | null,
  errors: string[],
): BirthdayStoryScenes["finale"] {
  if (!isPlainObject(rawFinale)) {
    errors.push("scenes.finale harus berupa objek.");
    return { headline: "", polaroidPhotoIndex: 0, polaroidCaption: "" };
  }

  const headline = validateStringField(
    rawFinale.headline,
    { label: "Judul penutup (finale.headline)", min: 1, max: 40 },
    errors,
  );

  const rawPhotoIdx = rawFinale.polaroidPhotoIndex;
  let polaroidPhotoIndex = 0;
  if (
    typeof rawPhotoIdx !== "number" ||
    !Number.isInteger(rawPhotoIdx) ||
    rawPhotoIdx < 0
  ) {
    errors.push(
      "finale.polaroidPhotoIndex harus berupa bilangan bulat lebih dari atau sama dengan 0.",
    );
  } else {
    polaroidPhotoIndex = rawPhotoIdx;
    if (photoCount !== null) {
      if (photoCount === 0 && rawPhotoIdx !== 0) {
        errors.push(
          "finale.polaroidPhotoIndex harus bernilai 0 saat daftar foto kosong.",
        );
      } else if (photoCount > 0 && rawPhotoIdx >= photoCount) {
        errors.push(
          "finale.polaroidPhotoIndex berada di luar jumlah foto yang tersedia.",
        );
      }
    }
  }

  const polaroidCaption = validateStringField(
    rawFinale.polaroidCaption,
    {
      label: "Keterangan polaroid (finale.polaroidCaption)",
      min: 0,
      max: 80,
      allowUndefined: true,
    },
    errors,
  );

  return { headline, polaroidPhotoIndex, polaroidCaption };
}

export function validateBirthdayStoryContent(
  raw: unknown,
  options?: { allowedAssetIds?: ReadonlySet<string> },
): BirthdayStoryValidationResult {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konten gift harus berupa objek JSON."],
    };
  }

  const sizeError = checkSerializedSizeWithinLimit(raw);
  if (sizeError !== null) {
    return { ok: false, errors: [sizeError] };
  }

  const errors: string[] = [];
  const meta = validateMetaForTemplate(raw.meta, "birthday-story", errors);
  const recipient = validateRecipient(raw.recipient, errors);
  const sender = validateSender(raw.sender, errors);
  const music = validateMusic(raw.music, errors);
  const validatedPhotos = validatePhotosWithLimit(
    raw.photos,
    MAX_BIRTHDAY_STORY_PHOTOS,
    options?.allowedAssetIds,
    errors,
  );
  const photoCount = validatedPhotos !== null ? validatedPhotos.length : null;

  let scenes: BirthdayStoryScenes;
  if (!isPlainObject(raw.scenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    scenes = {
      intro: { lines: [] },
      quiz: { enabled: false, questions: [] },
      letter: { enabled: false, paragraphs: [], signature: "" },
      finale: { headline: "", polaroidPhotoIndex: 0, polaroidCaption: "" },
    };
  } else {
    scenes = {
      intro: validateIntroScene(raw.scenes.intro, errors),
      quiz: validateQuizScene(raw.scenes.quiz, errors),
      letter: validateLetterScene(raw.scenes.letter, errors),
      finale: validateFinaleScene(raw.scenes.finale, photoCount, errors),
    };
  }

  const normalized: BirthdayStoryGiftContent = {
    meta,
    recipient,
    sender,
    music,
    photos: validatedPhotos ?? [],
    scenes,
  };

  const normalizedSizeError = checkSerializedSizeWithinLimit(normalized);
  if (normalizedSizeError !== null) {
    errors.push(normalizedSizeError);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: normalized };
}

function validateAnniversaryTimelineScene(
  rawTimeline: unknown,
  photoCount: number | null,
  errors: string[],
): AnniversaryScenes["timeline"] {
  if (!isPlainObject(rawTimeline)) {
    errors.push("scenes.timeline harus berupa objek.");
    return { items: [] };
  }
  if (!Array.isArray(rawTimeline.items)) {
    errors.push("scenes.timeline.items harus berupa daftar (array).");
    return { items: [] };
  }
  if (
    rawTimeline.items.length < MIN_ANNIVERSARY_TIMELINE_ITEMS ||
    rawTimeline.items.length > MAX_ANNIVERSARY_TIMELINE_ITEMS
  ) {
    errors.push(
      `scenes.timeline.items harus berisi ${MIN_ANNIVERSARY_TIMELINE_ITEMS} sampai ${MAX_ANNIVERSARY_TIMELINE_ITEMS} momen.`,
    );
  }

  const items: AnniversaryTimelineItem[] = [];
  for (let i = 0; i < rawTimeline.items.length; i += 1) {
    const rawItem = rawTimeline.items[i];
    const label = `Momen linimasa ke-${i + 1}`;
    if (!isPlainObject(rawItem)) {
      errors.push(`${label} harus berupa objek.`);
      continue;
    }

    const date = validateStringField(
      rawItem.date,
      { label: `Tanggal ${label}`, min: 0, max: 30, allowUndefined: true },
      errors,
    );
    const title = validateStringField(
      rawItem.title,
      { label: `Judul ${label}`, min: 1, max: 50 },
      errors,
    );
    const text = validateStringField(
      rawItem.text,
      { label: `Teks ${label}`, min: 1, max: 260 },
      errors,
    );

    let photoIndex: number | null = null;
    if (rawItem.photoIndex !== null) {
      const rawIdx = rawItem.photoIndex;
      if (
        typeof rawIdx !== "number" ||
        !Number.isInteger(rawIdx) ||
        rawIdx < 0
      ) {
        errors.push(
          `photoIndex pada ${label} harus bernilai null atau bilangan bulat >= 0.`,
        );
      } else {
        photoIndex = rawIdx;
        if (photoCount !== null) {
          if (photoCount === 0) {
            errors.push(
              `photoIndex pada ${label} harus null saat daftar foto kosong.`,
            );
          } else if (rawIdx >= photoCount) {
            errors.push(
              `photoIndex pada ${label} berada di luar jumlah foto yang tersedia.`,
            );
          }
        }
      }
    }

    items.push({ date, title, text, photoIndex });
  }

  return { items };
}

function validateAnniversaryScenes(
  rawScenes: unknown,
  photoCount: number | null,
  errors: string[],
): AnniversaryScenes {
  if (!isPlainObject(rawScenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    return {
      loading: { text: "" },
      hook: { text: "", nickname: "" },
      hero: { title: "", subtitle: "", cta: "" },
      timeline: { items: [] },
      gallery: { enabled: false, captionsFromPhotos: true },
      letter: { enabled: false, text: "" },
      interactive: {
        enabled: false,
        question: "",
        yesLabel: "",
        noLabel: "",
        afterYes: "",
      },
      closing: { headline: "", date: "", message: "" },
    };
  }

  const loading = isPlainObject(rawScenes.loading)
    ? {
        text: validateStringField(
          rawScenes.loading.text,
          { label: "Teks layar muat (loading.text)", min: 1, max: 60 },
          errors,
        ),
      }
    : (errors.push("scenes.loading harus berupa objek."), { text: "" });

  const hook = isPlainObject(rawScenes.hook)
    ? {
        text: validateStringField(
          rawScenes.hook.text,
          { label: "Kalimat pembuka (hook.text)", min: 1, max: 80 },
          errors,
        ),
        nickname: validateStringField(
          rawScenes.hook.nickname,
          {
            label: "Panggilan pada hook (hook.nickname)",
            min: 0,
            max: 30,
            allowUndefined: true,
          },
          errors,
        ),
      }
    : (errors.push("scenes.hook harus berupa objek."),
      { text: "", nickname: "" });

  const hero = isPlainObject(rawScenes.hero)
    ? {
        title: validateStringField(
          rawScenes.hero.title,
          { label: "Judul hero (hero.title)", min: 1, max: 60 },
          errors,
        ),
        subtitle: validateStringField(
          rawScenes.hero.subtitle,
          {
            label: "Subjudul hero (hero.subtitle)",
            min: 0,
            max: 140,
            allowUndefined: true,
          },
          errors,
        ),
        cta: validateStringField(
          rawScenes.hero.cta,
          { label: "Teks tombol mulai (hero.cta)", min: 1, max: 24 },
          errors,
        ),
      }
    : (errors.push("scenes.hero harus berupa objek."),
      { title: "", subtitle: "", cta: "" });

  const timeline = validateAnniversaryTimelineScene(
    rawScenes.timeline,
    photoCount,
    errors,
  );

  let gallery = { enabled: false, captionsFromPhotos: true };
  if (!isPlainObject(rawScenes.gallery)) {
    errors.push("scenes.gallery harus berupa objek.");
  } else {
    if (typeof rawScenes.gallery.enabled !== "boolean") {
      errors.push("scenes.gallery.enabled harus berupa boolean.");
    }
    let captionsFromPhotos = true;
    if (rawScenes.gallery.captionsFromPhotos !== undefined) {
      if (typeof rawScenes.gallery.captionsFromPhotos !== "boolean") {
        errors.push("scenes.gallery.captionsFromPhotos harus berupa boolean.");
      } else {
        captionsFromPhotos = rawScenes.gallery.captionsFromPhotos;
      }
    }
    gallery = {
      enabled: rawScenes.gallery.enabled === true,
      captionsFromPhotos,
    };
  }

  let letter = { enabled: false, text: "" };
  if (!isPlainObject(rawScenes.letter)) {
    errors.push("scenes.letter harus berupa objek.");
  } else {
    if (typeof rawScenes.letter.enabled !== "boolean") {
      errors.push("scenes.letter.enabled harus berupa boolean.");
    }
    const letterEnabled = rawScenes.letter.enabled === true;
    letter = {
      enabled: letterEnabled,
      text: validateStringField(
        rawScenes.letter.text,
        {
          label: "Isi surat (letter.text)",
          min: letterEnabled ? 1 : 0,
          max: MAX_LETTER_TOTAL_CHARS,
          allowUndefined: !letterEnabled,
        },
        errors,
      ),
    };
  }

  let interactive = {
    enabled: false,
    question: "",
    yesLabel: "",
    noLabel: "",
    afterYes: "",
  };
  if (!isPlainObject(rawScenes.interactive)) {
    errors.push("scenes.interactive harus berupa objek.");
  } else {
    if (typeof rawScenes.interactive.enabled !== "boolean") {
      errors.push("scenes.interactive.enabled harus berupa boolean.");
    }
    const interactiveEnabled = rawScenes.interactive.enabled === true;
    const minLen = interactiveEnabled ? 1 : 0;
    const allowUndefined = !interactiveEnabled;
    interactive = {
      enabled: interactiveEnabled,
      question: validateStringField(
        rawScenes.interactive.question,
        {
          label: "Pertanyaan interaktif (interactive.question)",
          min: minLen,
          max: 100,
          allowUndefined,
        },
        errors,
      ),
      yesLabel: validateStringField(
        rawScenes.interactive.yesLabel,
        {
          label: "Label tombol ya (interactive.yesLabel)",
          min: minLen,
          max: 24,
          allowUndefined,
        },
        errors,
      ),
      noLabel: validateStringField(
        rawScenes.interactive.noLabel,
        {
          label: "Label tombol tidak (interactive.noLabel)",
          min: minLen,
          max: 24,
          allowUndefined,
        },
        errors,
      ),
      afterYes: validateStringField(
        rawScenes.interactive.afterYes,
        {
          label: "Pesan setelah ya (interactive.afterYes)",
          min: minLen,
          max: 120,
          allowUndefined,
        },
        errors,
      ),
    };
  }

  const closing = isPlainObject(rawScenes.closing)
    ? {
        headline: validateStringField(
          rawScenes.closing.headline,
          { label: "Judul penutup (closing.headline)", min: 1, max: 50 },
          errors,
        ),
        date: validateStringField(
          rawScenes.closing.date,
          {
            label: "Tanggal penutup (closing.date)",
            min: 0,
            max: 30,
            allowUndefined: true,
          },
          errors,
        ),
        message: validateStringField(
          rawScenes.closing.message,
          {
            label: "Pesan penutup (closing.message)",
            min: 0,
            max: 120,
            allowUndefined: true,
          },
          errors,
        ),
      }
    : (errors.push("scenes.closing harus berupa objek."),
      { headline: "", date: "", message: "" });

  return {
    loading,
    hook,
    hero,
    timeline,
    gallery,
    letter,
    interactive,
    closing,
  };
}

export function validateAnniversaryContent(
  raw: unknown,
  options?: { allowedAssetIds?: ReadonlySet<string> },
): AnniversaryValidationResult {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konten gift harus berupa objek JSON."],
    };
  }

  const sizeError = checkSerializedSizeWithinLimit(raw);
  if (sizeError !== null) {
    return { ok: false, errors: [sizeError] };
  }

  const errors: string[] = [];
  const meta = validateMetaForTemplate(raw.meta, "anniversary", errors);
  const recipient = validateRecipient(raw.recipient, errors);
  const sender = validateSender(raw.sender, errors);
  const music = validateMusic(raw.music, errors);
  const validatedPhotos = validatePhotosWithLimit(
    raw.photos,
    MAX_ANNIVERSARY_PHOTOS,
    options?.allowedAssetIds,
    errors,
  );
  const photoCount = validatedPhotos !== null ? validatedPhotos.length : null;
  const scenes = validateAnniversaryScenes(raw.scenes, photoCount, errors);

  const normalized: AnniversaryGiftContent = {
    meta,
    recipient,
    sender,
    music,
    photos: validatedPhotos ?? [],
    scenes,
  };

  const normalizedSizeError = checkSerializedSizeWithinLimit(normalized);
  if (normalizedSizeError !== null) {
    errors.push(normalizedSizeError);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: normalized };
}

function validateGreetingLiteScenes(
  rawScenes: unknown,
  errors: string[],
): GreetingLiteScenes {
  if (!isPlainObject(rawScenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    return {
      occasion: "custom",
      cover: { title: OCCASION_DEFAULT_TITLES.custom },
      message: { text: "" },
      photos: { enabled: false },
      closing: { text: "", signature: "" },
    };
  }

  let occasion: GreetingOccasion = "custom";
  if (
    typeof rawScenes.occasion !== "string" ||
    !(GREETING_OCCASIONS as readonly string[]).includes(rawScenes.occasion)
  ) {
    errors.push(
      `scenes.occasion harus salah satu dari: ${GREETING_OCCASIONS.join(", ")}.`,
    );
  } else {
    occasion = rawScenes.occasion as GreetingOccasion;
  }

  let coverTitle = "";
  if (!isPlainObject(rawScenes.cover)) {
    errors.push("scenes.cover harus berupa objek.");
  } else {
    const rawTitle = validateStringField(
      rawScenes.cover.title,
      {
        label: "Judul sampul (cover.title)",
        min: 0,
        max: 50,
        allowUndefined: true,
      },
      errors,
    );
    coverTitle =
      rawTitle.length > 0 ? rawTitle : OCCASION_DEFAULT_TITLES[occasion];
  }

  const message = isPlainObject(rawScenes.message)
    ? {
        text: validateStringField(
          rawScenes.message.text,
          { label: "Pesan utama (message.text)", min: 1, max: 900 },
          errors,
        ),
      }
    : (errors.push("scenes.message harus berupa objek."), { text: "" });

  let photosScene = { enabled: false };
  if (!isPlainObject(rawScenes.photos)) {
    errors.push("scenes.photos harus berupa objek.");
  } else {
    if (typeof rawScenes.photos.enabled !== "boolean") {
      errors.push("scenes.photos.enabled harus berupa boolean.");
    }
    photosScene = { enabled: rawScenes.photos.enabled === true };
  }

  const closing = isPlainObject(rawScenes.closing)
    ? {
        text: validateStringField(
          rawScenes.closing.text,
          {
            label: "Pesan penutup (closing.text)",
            min: 0,
            max: 100,
            allowUndefined: true,
          },
          errors,
        ),
        signature: validateStringField(
          rawScenes.closing.signature,
          {
            label: "Tanda tangan penutup (closing.signature)",
            min: 0,
            max: 60,
            allowUndefined: true,
          },
          errors,
        ),
      }
    : (errors.push("scenes.closing harus berupa objek."),
      { text: "", signature: "" });

  return {
    occasion,
    cover: { title: coverTitle },
    message,
    photos: photosScene,
    closing,
  };
}

export function validateGreetingLiteContent(
  raw: unknown,
  options?: { allowedAssetIds?: ReadonlySet<string> },
): GreetingLiteValidationResult {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konten gift harus berupa objek JSON."],
    };
  }

  const sizeError = checkSerializedSizeWithinLimit(raw);
  if (sizeError !== null) {
    return { ok: false, errors: [sizeError] };
  }

  const errors: string[] = [];
  const meta = validateMetaForTemplate(raw.meta, "greeting-lite", errors);
  const recipient = validateRecipient(raw.recipient, errors);
  const sender = validateSender(raw.sender, errors);
  const music = validateMusic(raw.music, errors);
  const validatedPhotos = validatePhotosWithLimit(
    raw.photos,
    MAX_GREETING_LITE_PHOTOS,
    options?.allowedAssetIds,
    errors,
  );
  const scenes = validateGreetingLiteScenes(raw.scenes, errors);

  const normalized: GreetingLiteGiftContent = {
    meta,
    recipient,
    sender,
    music,
    photos: validatedPhotos ?? [],
    scenes,
  };

  const normalizedSizeError = checkSerializedSizeWithinLimit(normalized);
  if (normalizedSizeError !== null) {
    errors.push(normalizedSizeError);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: normalized };
}

export function validateGiftContent(
  templateId: string,
  raw: unknown,
  options?: { allowedAssetIds?: ReadonlySet<string> },
): { ok: true; value: AnyGiftContent } | { ok: false; errors: string[] } {
  switch (templateId) {
    case "birthday-story":
      return validateBirthdayStoryContent(raw, options);
    case "anniversary":
      return validateAnniversaryContent(raw, options);
    case "greeting-lite":
      return validateGreetingLiteContent(raw, options);
    default:
      return {
        ok: false,
        errors: [`Template "${templateId}" tidak dikenal.`],
      };
  }
}
