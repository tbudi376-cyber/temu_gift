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

const MAX_PHOTOS = 12;
const MAX_INTRO_LINES = 4;
const MAX_QUIZ_QUESTIONS = 5;
const MIN_QUIZ_OPTIONS = 2;
const MAX_QUIZ_OPTIONS = 4;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_TOTAL_CHARS = 1500;

export type ThemeValidationResult =
  | { ok: true; value: GiftThemeConfig }
  | { ok: false; errors: string[] };

export type BirthdayStoryValidationResult =
  | { ok: true; value: BirthdayStoryGiftContent }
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

function validateMeta(
  rawMeta: unknown,
  errors: string[],
): BirthdayStoryMeta {
  if (!isPlainObject(rawMeta)) {
    errors.push("Bagian meta harus berupa objek.");
    return { templateId: "birthday-story", schemaVersion: 1, lang: "id" };
  }

  if (rawMeta.templateId !== "birthday-story") {
    errors.push('meta.templateId harus bernilai "birthday-story".');
  }
  if (rawMeta.schemaVersion !== 1) {
    errors.push("meta.schemaVersion harus bernilai 1.");
  }
  if (rawMeta.lang !== "id") {
    errors.push('meta.lang harus bernilai "id".');
  }

  return { templateId: "birthday-story", schemaVersion: 1, lang: "id" };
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

function validatePhotos(
  rawPhotos: unknown,
  allowedAssetIds: ReadonlySet<string> | undefined,
  errors: string[],
): BirthdayStoryPhoto[] | null {
  if (!Array.isArray(rawPhotos)) {
    errors.push("Bagian photos harus berupa daftar (array).");
    return null;
  }

  if (rawPhotos.length > MAX_PHOTOS) {
    errors.push(`Jumlah foto maksimal ${MAX_PHOTOS} item.`);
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

  const errors: string[] = [];

  let rawJsonTooLarge = false;
  try {
    if (JSON.stringify(raw).length > MAX_CONTENT_JSON_CHARS) {
      rawJsonTooLarge = true;
      errors.push(
        "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
      );
    }
  } catch {
    return {
      ok: false,
      errors: ["Konten gift tidak dapat diserialisasi menjadi JSON yang valid."],
    };
  }

  const meta = validateMeta(raw.meta, errors);

  let recipientName = "";
  let recipientNickname = "";
  if (!isPlainObject(raw.recipient)) {
    errors.push("Bagian recipient harus berupa objek.");
  } else {
    recipientName = validateStringField(
      raw.recipient.name,
      { label: "Nama penerima (recipient.name)", min: 1, max: 40 },
      errors,
    );
    recipientNickname = validateStringField(
      raw.recipient.nickname,
      {
        label: "Nama panggilan penerima (recipient.nickname)",
        min: 0,
        max: 30,
        allowUndefined: true,
      },
      errors,
    );
  }

  let senderName = "";
  if (!isPlainObject(raw.sender)) {
    errors.push("Bagian sender harus berupa objek.");
  } else {
    senderName = validateStringField(
      raw.sender.name,
      { label: "Nama pengirim (sender.name)", min: 1, max: 40 },
      errors,
    );
  }

  const music = validateMusic(raw.music, errors);
  const validatedPhotos = validatePhotos(
    raw.photos,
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
    recipient: {
      name: recipientName,
      nickname: recipientNickname,
    },
    sender: {
      name: senderName,
    },
    music,
    photos: validatedPhotos ?? [],
    scenes,
  };

  if (!rawJsonTooLarge && JSON.stringify(normalized).length > MAX_CONTENT_JSON_CHARS) {
    errors.push(
      "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, value: normalized };
}
