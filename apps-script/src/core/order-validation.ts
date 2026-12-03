import { validateAndNormalizeEmbedUrl } from "./embed";
import {
  type AnniversaryGiftContent,
  type AnniversaryScenes,
  type AnniversaryTimelineItem,
  type AnniversaryValidationResult,
  type AnyGiftContent,
  type BirthdayStoryGiftContent,
  type BirthdayStoryMeta,
  type BirthdayStoryMusic,
  type BirthdayStoryPhoto,
  type BirthdayStoryQuizQuestion,
  type BirthdayStoryScenes,
  type BirthdayStoryValidationResult,
  GREETING_OCCASIONS,
  type GreetingLiteGiftContent,
  type GreetingLiteScenes,
  type GreetingLiteValidationResult,
  type GreetingOccasion,
  MAX_ANNIVERSARY_PHOTOS,
  MAX_BIRTHDAY_STORY_PHOTOS,
  MAX_CONTENT_JSON_CHARS,
  MAX_GREETING_LITE_PHOTOS,
} from "./gift-validation";

export const ORDERABLE_TEMPLATE_IDS = [
  "birthday-story",
  "anniversary",
  "greeting-lite",
] as const;

export type OrderableTemplateId = (typeof ORDERABLE_TEMPLATE_IDS)[number];

export const MAX_BUYER_NAME_LENGTH = 60;
export const MIN_ORDER_PASSWORD_LENGTH = 4;
export const MAX_ORDER_PASSWORD_LENGTH = 60;
export const MAX_PASSWORD_HINT_LENGTH = 80;

const MAX_INTRO_LINES = 4;
const MAX_QUIZ_QUESTIONS = 5;
const MAX_QUIZ_OPTIONS = 4;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_TOTAL_CHARS = 1500;
const MAX_ANNIVERSARY_TIMELINE_ITEMS = 8;

const WHATSAPP_NORMALIZED_REGEX = /^62[1-9]\d{7,12}$/;
const FORMULA_TRIGGER_CHARS = new Set(["=", "+", "-", "@"]);
const FORMULA_LEADING_CONTROL_CHARS = new Set(["\t", "\r", "\n"]);

/**
 * Mendeteksi awalan yang dapat memicu eksekusi formula pada Google Sheets.
 */
export function hasFormulaTriggerPrefix(value: string): boolean {
  if (value.length === 0) {
    return false;
  }
  if (FORMULA_LEADING_CONTROL_CHARS.has(value[0])) {
    return true;
  }
  const trimmedStart = value.trimStart();
  return trimmedStart.length > 0 && FORMULA_TRIGGER_CHARS.has(trimmedStart[0]);
}

export type FieldValidationResult<T = string> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export type BirthdayStoryDraftObject = {
  meta: BirthdayStoryMeta;
  recipient: BirthdayStoryGiftContent["recipient"];
  sender: BirthdayStoryGiftContent["sender"];
  music: BirthdayStoryMusic;
  photos: BirthdayStoryPhoto[];
  scenes: BirthdayStoryScenes;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateOptionalTextField(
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

/**
 * Memastikan templateId termasuk daftar template yang dapat dipesan pada fase aktif.
 */
export function isOrderableTemplateId(id: unknown): id is OrderableTemplateId {
  return (
    typeof id === "string" &&
    (ORDERABLE_TEMPLATE_IDS as readonly string[]).includes(id)
  );
}

/**
 * Menormalkan nomor WhatsApp Indonesia (0..., +62..., 62...) ke format 62... (10-15 digit).
 * Mengembalikan string kosong bila input mengandung huruf atau tidak valid.
 */
export function normalizeWhatsappNumber(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || /[A-Za-z]/.test(trimmed)) {
    return "";
  }

  const compact = trimmed.replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(compact)) {
    return "";
  }

  let digits = "";
  if (compact.startsWith("+")) {
    const afterPlus = compact.slice(1);
    if (!afterPlus.startsWith("62")) {
      return "";
    }
    digits = afterPlus;
  } else if (compact.startsWith("0")) {
    digits = `62${compact.slice(1)}`;
  } else if (compact.startsWith("62")) {
    digits = compact;
  } else {
    return "";
  }

  return WHATSAPP_NORMALIZED_REGEX.test(digits) ? digits : "";
}

/**
 * Memvalidasi nama pembeli (wajib saat submit, opsional saat simpan draf).
 */
export function validateBuyerName(
  raw: unknown,
  required: boolean,
): FieldValidationResult {
  if (raw === undefined || raw === null) {
    return required
      ? { ok: false, error: "Nama pembeli tidak boleh kosong." }
      : { ok: true, value: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Nama pembeli harus berupa teks." };
  }
  if (hasFormulaTriggerPrefix(raw)) {
    return {
      ok: false,
      error: "Nama pembeli tidak boleh diawali karakter khusus (=, +, -, @).",
    };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return required
      ? { ok: false, error: "Nama pembeli tidak boleh kosong." }
      : { ok: true, value: "" };
  }
  if (trimmed.length > MAX_BUYER_NAME_LENGTH) {
    return {
      ok: false,
      error: `Nama pembeli maksimal ${MAX_BUYER_NAME_LENGTH} karakter.`,
    };
  }
  return { ok: true, value: trimmed };
}

/**
 * Memvalidasi dan menormalkan nomor WhatsApp pembeli.
 */
export function validateBuyerWhatsapp(
  raw: unknown,
  required: boolean,
): FieldValidationResult {
  if (raw === undefined || raw === null) {
    return required
      ? { ok: false, error: "Nomor WhatsApp pembeli tidak boleh kosong." }
      : { ok: true, value: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Nomor WhatsApp pembeli harus berupa teks." };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return required
      ? { ok: false, error: "Nomor WhatsApp pembeli tidak boleh kosong." }
      : { ok: true, value: "" };
  }
  const normalized = normalizeWhatsappNumber(trimmed);
  if (!normalized) {
    return {
      ok: false,
      error:
        "Nomor WhatsApp tidak valid. Gunakan nomor Indonesia (contoh: 081234567890).",
    };
  }
  return { ok: true, value: normalized };
}

/**
 * Memvalidasi kata sandi gift opsional (4-60 karakter bila diisi) serta petunjuk (maks 80 karakter).
 */
export function validateOrderPasswordInput(
  rawPassword: unknown,
  rawHint: unknown,
): FieldValidationResult<{ password: string; hint: string }> {
  let password = "";
  if (rawPassword !== undefined && rawPassword !== null) {
    if (typeof rawPassword !== "string") {
      return { ok: false, error: "Kata sandi harus berupa teks." };
    }
    if (rawPassword.length > 0) {
      if (rawPassword.trim().length === 0) {
        return {
          ok: false,
          error: "Kata sandi tidak boleh hanya berisi spasi.",
        };
      }
      if (rawPassword.length < MIN_ORDER_PASSWORD_LENGTH) {
        return {
          ok: false,
          error: `Kata sandi minimal ${MIN_ORDER_PASSWORD_LENGTH} karakter.`,
        };
      }
      if (rawPassword.length > MAX_ORDER_PASSWORD_LENGTH) {
        return {
          ok: false,
          error: `Kata sandi maksimal ${MAX_ORDER_PASSWORD_LENGTH} karakter.`,
        };
      }
      password = rawPassword;
    }
  }

  let hint = "";
  if (rawHint !== undefined && rawHint !== null) {
    if (typeof rawHint !== "string") {
      return { ok: false, error: "Petunjuk kata sandi harus berupa teks." };
    }
    if (hasFormulaTriggerPrefix(rawHint)) {
      return {
        ok: false,
        error:
          "Petunjuk kata sandi tidak boleh diawali karakter khusus (=, +, -, @).",
      };
    }
    hint = rawHint.trim();
    if (hint.length > MAX_PASSWORD_HINT_LENGTH) {
      return {
        ok: false,
        error: `Petunjuk kata sandi maksimal ${MAX_PASSWORD_HINT_LENGTH} karakter.`,
      };
    }
  }

  return { ok: true, value: { password, hint } };
}

/**
 * Membuat struktur konten awal kosong yang valid untuk draf template birthday-story.
 */
export function createDefaultBirthdayStoryDraftContent(): BirthdayStoryDraftObject {
  return {
    meta: {
      templateId: "birthday-story",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: "",
      nickname: "",
    },
    sender: {
      name: "",
    },
    music: {
      mode: "none",
    },
    photos: [],
    scenes: {
      intro: {
        lines: [],
      },
      quiz: {
        enabled: false,
        questions: [],
      },
      letter: {
        enabled: false,
        paragraphs: [],
        signature: "",
      },
      finale: {
        headline: "",
        polaroidPhotoIndex: 0,
        polaroidCaption: "",
      },
    },
  };
}

/**
 * Membuat struktur konten awal kosong yang valid untuk draf template anniversary.
 */
export function createDefaultAnniversaryDraftContent(): AnniversaryGiftContent {
  return {
    meta: {
      templateId: "anniversary",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: "",
      nickname: "",
    },
    sender: {
      name: "",
    },
    music: {
      mode: "none",
    },
    photos: [],
    scenes: {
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
    },
  };
}

/**
 * Membuat struktur konten awal kosong yang valid untuk draf template greeting-lite.
 */
export function createDefaultGreetingLiteDraftContent(): GreetingLiteGiftContent {
  return {
    meta: {
      templateId: "greeting-lite",
      schemaVersion: 1,
      lang: "id",
    },
    recipient: {
      name: "",
      nickname: "",
    },
    sender: {
      name: "",
    },
    music: {
      mode: "none",
    },
    photos: [],
    scenes: {
      occasion: "ulang_tahun",
      cover: { title: "" },
      message: { text: "" },
      photos: { enabled: false },
      closing: { text: "", signature: "" },
    },
  };
}

/**
 * Membuat struktur konten awal kosong yang valid sesuai templateId.
 */
export function createDefaultDraftContent(
  templateId: OrderableTemplateId,
): AnyGiftContent {
  switch (templateId) {
    case "birthday-story":
      return createDefaultBirthdayStoryDraftContent();
    case "anniversary":
      return createDefaultAnniversaryDraftContent();
    case "greeting-lite":
      return createDefaultGreetingLiteDraftContent();
  }
}

function validateDraftMetaForTemplate<T extends OrderableTemplateId>(
  rawMeta: unknown,
  expectedTemplateId: T,
  errors: string[],
): { templateId: T; schemaVersion: 1; lang: "id" } {
  if (rawMeta === undefined) {
    return { templateId: expectedTemplateId, schemaVersion: 1, lang: "id" };
  }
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

function validateDraftMusic(
  rawMusic: unknown,
  errors: string[],
): BirthdayStoryMusic {
  if (rawMusic === undefined) {
    return { mode: "none" };
  }
  if (!isPlainObject(rawMusic)) {
    errors.push("Bagian music harus berupa objek.");
    return { mode: "none" };
  }

  const mode = rawMusic.mode;
  if (mode === "none") {
    return { mode: "none" };
  }
  if (mode === "library") {
    const trackId = validateOptionalTextField(
      rawMusic.trackId,
      {
        label: "ID lagu library (music.trackId)",
        min: 0,
        max: 60,
        allowUndefined: true,
      },
      errors,
    );
    return { mode: "library", trackId };
  }
  if (mode === "embed") {
    if (rawMusic.embedUrl === undefined) {
      return { mode: "embed", embedUrl: "" };
    }
    if (typeof rawMusic.embedUrl !== "string") {
      errors.push("URL embed musik harus berupa teks.");
      return { mode: "embed", embedUrl: "" };
    }
    if (rawMusic.embedUrl.trim().length === 0) {
      return { mode: "embed", embedUrl: "" };
    }
    const embedResult = validateAndNormalizeEmbedUrl(rawMusic.embedUrl);
    if (!embedResult.ok) {
      errors.push(embedResult.error);
      return { mode: "embed", embedUrl: "" };
    }
    return { mode: "embed", embedUrl: embedResult.embedUrl };
  }

  errors.push('Mode musik harus salah satu dari "library", "embed", atau "none".');
  return { mode: "none" };
}

function validateDraftPhotosWithLimit(
  rawPhotos: unknown,
  maxPhotos: number,
  allowedAssetIds: ReadonlySet<string> | undefined,
  errors: string[],
): BirthdayStoryPhoto[] | null {
  if (rawPhotos === undefined) {
    return [];
  }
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

    const assetId = validateOptionalTextField(
      item.assetId,
      { label: `assetId ${indexLabel}`, min: 1, max: 80 },
      errors,
    );
    if (allowedAssetIds && assetId.length > 0 && !allowedAssetIds.has(assetId)) {
      errors.push(`${indexLabel} (${assetId}) tidak terdaftar pada order ini.`);
    }

    const caption = validateOptionalTextField(
      item.caption,
      { label: `Keterangan ${indexLabel}`, min: 0, max: 80, allowUndefined: true },
      errors,
    );

    normalized.push({ assetId, caption });
  }
  return normalized;
}

function validateDraftIntroScene(
  rawIntro: unknown,
  errors: string[],
): { lines: string[] } {
  if (rawIntro === undefined) {
    return { lines: [] };
  }
  if (!isPlainObject(rawIntro)) {
    errors.push("scenes.intro harus berupa objek.");
    return { lines: [] };
  }
  if (rawIntro.lines === undefined) {
    return { lines: [] };
  }
  if (!Array.isArray(rawIntro.lines)) {
    errors.push("scenes.intro.lines harus berupa daftar (array).");
    return { lines: [] };
  }
  if (rawIntro.lines.length > MAX_INTRO_LINES) {
    errors.push(`scenes.intro.lines maksimal ${MAX_INTRO_LINES} baris.`);
  }

  const lines: string[] = [];
  for (let i = 0; i < rawIntro.lines.length; i += 1) {
    const line = validateOptionalTextField(
      rawIntro.lines[i],
      { label: `Baris intro ke-${i + 1}`, min: 0, max: 60 },
      errors,
    );
    lines.push(line);
  }
  return { lines };
}

function validateDraftQuizScene(
  rawQuiz: unknown,
  errors: string[],
): BirthdayStoryScenes["quiz"] {
  if (rawQuiz === undefined) {
    return { enabled: false, questions: [] };
  }
  if (!isPlainObject(rawQuiz)) {
    errors.push("scenes.quiz harus berupa objek.");
    return { enabled: false, questions: [] };
  }

  let enabled = false;
  if (rawQuiz.enabled !== undefined) {
    if (typeof rawQuiz.enabled !== "boolean") {
      errors.push("scenes.quiz.enabled harus berupa boolean.");
    } else {
      enabled = rawQuiz.enabled;
    }
  }

  if (rawQuiz.questions === undefined) {
    return { enabled, questions: [] };
  }
  if (!Array.isArray(rawQuiz.questions)) {
    errors.push("scenes.quiz.questions harus berupa daftar (array).");
    return { enabled, questions: [] };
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

    const q = validateOptionalTextField(
      rawQuestion.q,
      { label: `Teks ${qLabel}`, min: 0, max: 120, allowUndefined: true },
      errors,
    );

    const options: string[] = [];
    if (rawQuestion.options !== undefined) {
      if (!Array.isArray(rawQuestion.options)) {
        errors.push(`Opsi ${qLabel} harus berupa daftar (array).`);
      } else {
        if (rawQuestion.options.length > MAX_QUIZ_OPTIONS) {
          errors.push(`Opsi ${qLabel} maksimal ${MAX_QUIZ_OPTIONS} pilihan.`);
        }
        for (let j = 0; j < rawQuestion.options.length; j += 1) {
          const opt = validateOptionalTextField(
            rawQuestion.options[j],
            {
              label: `Opsi ke-${j + 1} pada ${qLabel}`,
              min: 0,
              max: 60,
              allowUndefined: true,
            },
            errors,
          );
          options.push(opt);
        }
      }
    }

    let correctIndex = 0;
    if (rawQuestion.correctIndex !== undefined) {
      const rawIndex = rawQuestion.correctIndex;
      if (typeof rawIndex !== "number" || !Number.isInteger(rawIndex) || rawIndex < 0) {
        errors.push(
          `correctIndex pada ${qLabel} harus berupa bilangan bulat non-negatif.`,
        );
      } else if (options.length > 0 && rawIndex >= options.length) {
        errors.push(
          `correctIndex pada ${qLabel} berada di luar rentang indeks opsi yang tersedia.`,
        );
      } else {
        correctIndex = rawIndex;
      }
    }

    questions.push({ q, options, correctIndex });
  }

  return { enabled, questions };
}

function validateDraftLetterScene(
  rawLetter: unknown,
  errors: string[],
): BirthdayStoryScenes["letter"] {
  if (rawLetter === undefined) {
    return { enabled: false, paragraphs: [], signature: "" };
  }
  if (!isPlainObject(rawLetter)) {
    errors.push("scenes.letter harus berupa objek.");
    return { enabled: false, paragraphs: [], signature: "" };
  }

  let enabled = false;
  if (rawLetter.enabled !== undefined) {
    if (typeof rawLetter.enabled !== "boolean") {
      errors.push("scenes.letter.enabled harus berupa boolean.");
    } else {
      enabled = rawLetter.enabled;
    }
  }

  const paragraphs: string[] = [];
  if (rawLetter.paragraphs !== undefined) {
    if (!Array.isArray(rawLetter.paragraphs)) {
      errors.push("scenes.letter.paragraphs harus berupa daftar (array).");
    } else {
      if (rawLetter.paragraphs.length > MAX_LETTER_PARAGRAPHS) {
        errors.push(`Jumlah paragraf surat maksimal ${MAX_LETTER_PARAGRAPHS}.`);
      }
      let totalChars = 0;
      for (let i = 0; i < rawLetter.paragraphs.length; i += 1) {
        const p = validateOptionalTextField(
          rawLetter.paragraphs[i],
          {
            label: `Paragraf surat ke-${i + 1}`,
            min: 0,
            max: MAX_LETTER_PARAGRAPH_CHARS,
            allowUndefined: true,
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
    }
  }

  const signature = validateOptionalTextField(
    rawLetter.signature,
    { label: "Tanda tangan surat", min: 0, max: 60, allowUndefined: true },
    errors,
  );

  return { enabled, paragraphs, signature };
}

function validateDraftFinaleScene(
  rawFinale: unknown,
  photoCount: number | null,
  errors: string[],
): BirthdayStoryScenes["finale"] {
  if (rawFinale === undefined) {
    return { headline: "", polaroidPhotoIndex: 0, polaroidCaption: "" };
  }
  if (!isPlainObject(rawFinale)) {
    errors.push("scenes.finale harus berupa objek.");
    return { headline: "", polaroidPhotoIndex: 0, polaroidCaption: "" };
  }

  const headline = validateOptionalTextField(
    rawFinale.headline,
    {
      label: "Judul penutup (finale.headline)",
      min: 0,
      max: 40,
      allowUndefined: true,
    },
    errors,
  );

  let polaroidPhotoIndex = 0;
  if (rawFinale.polaroidPhotoIndex !== undefined) {
    const rawPhotoIdx = rawFinale.polaroidPhotoIndex;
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
  }

  const polaroidCaption = validateOptionalTextField(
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

function validateDraftCommonEnvelope<T extends OrderableTemplateId>(
  raw: unknown,
  templateId: T,
  maxPhotos: number,
  opts: { allowedAssetIds?: ReadonlySet<string> } | undefined,
):
  | {
      ok: true;
      rawObj: Record<string, unknown>;
      errors: string[];
      meta: { templateId: T; schemaVersion: 1; lang: "id" };
      recipient: BirthdayStoryGiftContent["recipient"];
      sender: BirthdayStoryGiftContent["sender"];
      music: BirthdayStoryMusic;
      photos: BirthdayStoryPhoto[];
      photoCount: number | null;
    }
  | { ok: false; errors: string[] } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konten draf gift harus berupa objek JSON."],
    };
  }

  try {
    if (JSON.stringify(raw).length > MAX_CONTENT_JSON_CHARS) {
      return {
        ok: false,
        errors: [
          "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
        ],
      };
    }
  } catch {
    return {
      ok: false,
      errors: ["Konten draf gift tidak dapat diserialisasi menjadi JSON yang valid."],
    };
  }

  const errors: string[] = [];
  const meta = validateDraftMetaForTemplate(raw.meta, templateId, errors);

  let recipientName = "";
  let recipientNickname = "";
  if (raw.recipient !== undefined) {
    if (!isPlainObject(raw.recipient)) {
      errors.push("Bagian recipient harus berupa objek.");
    } else {
      recipientName = validateOptionalTextField(
        raw.recipient.name,
        {
          label: "Nama penerima (recipient.name)",
          min: 0,
          max: 40,
          allowUndefined: true,
        },
        errors,
      );
      recipientNickname = validateOptionalTextField(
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
  }

  let senderName = "";
  if (raw.sender !== undefined) {
    if (!isPlainObject(raw.sender)) {
      errors.push("Bagian sender harus berupa objek.");
    } else {
      senderName = validateOptionalTextField(
        raw.sender.name,
        {
          label: "Nama pengirim (sender.name)",
          min: 0,
          max: 40,
          allowUndefined: true,
        },
        errors,
      );
    }
  }

  const music = validateDraftMusic(raw.music, errors);
  const validatedPhotos = validateDraftPhotosWithLimit(
    raw.photos,
    maxPhotos,
    opts?.allowedAssetIds,
    errors,
  );
  const photoCount = validatedPhotos !== null ? validatedPhotos.length : null;

  return {
    ok: true,
    rawObj: raw,
    errors,
    meta,
    recipient: { name: recipientName, nickname: recipientNickname },
    sender: { name: senderName },
    music,
    photos: validatedPhotos ?? [],
    photoCount,
  };
}

function finalizeDraftResult<T extends AnyGiftContent>(
  normalized: T,
  errors: string[],
): { ok: true; value: T } | { ok: false; errors: string[] } {
  if (JSON.stringify(normalized).length > MAX_CONTENT_JSON_CHARS) {
    errors.push(
      "Ukuran serialisasi konten gift melebihi batas maksimal 50.000 karakter.",
    );
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: normalized };
}

/**
 * Memvalidasi konten draf parsial birthday-story untuk aksi saveOrder.
 * Mengizinkan field teks kosong saat draf belum lengkap, namun menegakkan batas
 * tipe, panjang maksimum, ukuran JSON <= 50.000 karakter, assetId milik order, dan embedUrl valid.
 */
export function validateBirthdayStoryDraftContent(
  raw: unknown,
  opts?: { allowedAssetIds?: ReadonlySet<string> },
): BirthdayStoryValidationResult {
  const envelope = validateDraftCommonEnvelope(
    raw,
    "birthday-story",
    MAX_BIRTHDAY_STORY_PHOTOS,
    opts,
  );
  if (!envelope.ok) {
    return envelope;
  }

  const { rawObj, errors, meta, recipient, sender, music, photos, photoCount } =
    envelope;

  let scenes: BirthdayStoryScenes;
  if (rawObj.scenes === undefined) {
    scenes = createDefaultBirthdayStoryDraftContent().scenes;
  } else if (!isPlainObject(rawObj.scenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    scenes = createDefaultBirthdayStoryDraftContent().scenes;
  } else {
    scenes = {
      intro: validateDraftIntroScene(rawObj.scenes.intro, errors),
      quiz: validateDraftQuizScene(rawObj.scenes.quiz, errors),
      letter: validateDraftLetterScene(rawObj.scenes.letter, errors),
      finale: validateDraftFinaleScene(rawObj.scenes.finale, photoCount, errors),
    };
  }

  return finalizeDraftResult(
    { meta: meta as BirthdayStoryMeta, recipient, sender, music, photos, scenes },
    errors,
  );
}

function validateDraftAnniversaryTimelineScene(
  rawTimeline: unknown,
  photoCount: number | null,
  errors: string[],
): AnniversaryScenes["timeline"] {
  if (rawTimeline === undefined) {
    return { items: [] };
  }
  if (!isPlainObject(rawTimeline)) {
    errors.push("scenes.timeline harus berupa objek.");
    return { items: [] };
  }
  if (rawTimeline.items === undefined) {
    return { items: [] };
  }
  if (!Array.isArray(rawTimeline.items)) {
    errors.push("scenes.timeline.items harus berupa daftar (array).");
    return { items: [] };
  }
  if (rawTimeline.items.length > MAX_ANNIVERSARY_TIMELINE_ITEMS) {
    errors.push(
      `scenes.timeline.items maksimal ${MAX_ANNIVERSARY_TIMELINE_ITEMS} momen.`,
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

    const date = validateOptionalTextField(
      rawItem.date,
      { label: `Tanggal ${label}`, min: 0, max: 30, allowUndefined: true },
      errors,
    );
    const title = validateOptionalTextField(
      rawItem.title,
      { label: `Judul ${label}`, min: 0, max: 50, allowUndefined: true },
      errors,
    );
    const text = validateOptionalTextField(
      rawItem.text,
      { label: `Teks ${label}`, min: 0, max: 260, allowUndefined: true },
      errors,
    );

    let photoIndex: number | null = null;
    if (rawItem.photoIndex !== undefined && rawItem.photoIndex !== null) {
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

function validateDraftBooleanField(
  rawVal: unknown,
  fallback: boolean,
  label: string,
  errors: string[],
): boolean {
  if (rawVal === undefined) {
    return fallback;
  }
  if (typeof rawVal !== "boolean") {
    errors.push(`${label} harus berupa boolean.`);
    return fallback;
  }
  return rawVal;
}

/**
 * Memvalidasi konten draf parsial anniversary untuk aksi saveOrder.
 */
export function validateAnniversaryDraftContent(
  raw: unknown,
  opts?: { allowedAssetIds?: ReadonlySet<string> },
): AnniversaryValidationResult {
  const envelope = validateDraftCommonEnvelope(
    raw,
    "anniversary",
    MAX_ANNIVERSARY_PHOTOS,
    opts,
  );
  if (!envelope.ok) {
    return envelope;
  }

  const { rawObj, errors, meta, recipient, sender, music, photos, photoCount } =
    envelope;
  const defaults = createDefaultAnniversaryDraftContent().scenes;
  let scenes: AnniversaryScenes;

  if (rawObj.scenes === undefined) {
    scenes = defaults;
  } else if (!isPlainObject(rawObj.scenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    scenes = defaults;
  } else {
    const rs = rawObj.scenes;

    let loading = defaults.loading;
    if (rs.loading !== undefined) {
      if (!isPlainObject(rs.loading)) {
        errors.push("scenes.loading harus berupa objek.");
      } else {
        loading = {
          text: validateOptionalTextField(
            rs.loading.text,
            { label: "Teks layar muat (loading.text)", min: 0, max: 60, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let hook = defaults.hook;
    if (rs.hook !== undefined) {
      if (!isPlainObject(rs.hook)) {
        errors.push("scenes.hook harus berupa objek.");
      } else {
        hook = {
          text: validateOptionalTextField(
            rs.hook.text,
            { label: "Kalimat pembuka (hook.text)", min: 0, max: 80, allowUndefined: true },
            errors,
          ),
          nickname: validateOptionalTextField(
            rs.hook.nickname,
            { label: "Panggilan pada hook (hook.nickname)", min: 0, max: 30, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let hero = defaults.hero;
    if (rs.hero !== undefined) {
      if (!isPlainObject(rs.hero)) {
        errors.push("scenes.hero harus berupa objek.");
      } else {
        hero = {
          title: validateOptionalTextField(
            rs.hero.title,
            { label: "Judul hero (hero.title)", min: 0, max: 60, allowUndefined: true },
            errors,
          ),
          subtitle: validateOptionalTextField(
            rs.hero.subtitle,
            { label: "Subjudul hero (hero.subtitle)", min: 0, max: 140, allowUndefined: true },
            errors,
          ),
          cta: validateOptionalTextField(
            rs.hero.cta,
            { label: "Teks tombol mulai (hero.cta)", min: 0, max: 24, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    const timeline = validateDraftAnniversaryTimelineScene(
      rs.timeline,
      photoCount,
      errors,
    );

    let gallery = defaults.gallery;
    if (rs.gallery !== undefined) {
      if (!isPlainObject(rs.gallery)) {
        errors.push("scenes.gallery harus berupa objek.");
      } else {
        gallery = {
          enabled: validateDraftBooleanField(
            rs.gallery.enabled,
            false,
            "scenes.gallery.enabled",
            errors,
          ),
          captionsFromPhotos: validateDraftBooleanField(
            rs.gallery.captionsFromPhotos,
            true,
            "scenes.gallery.captionsFromPhotos",
            errors,
          ),
        };
      }
    }

    let letter = defaults.letter;
    if (rs.letter !== undefined) {
      if (!isPlainObject(rs.letter)) {
        errors.push("scenes.letter harus berupa objek.");
      } else {
        letter = {
          enabled: validateDraftBooleanField(
            rs.letter.enabled,
            false,
            "scenes.letter.enabled",
            errors,
          ),
          text: validateOptionalTextField(
            rs.letter.text,
            { label: "Isi surat (letter.text)", min: 0, max: MAX_LETTER_TOTAL_CHARS, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let interactive = defaults.interactive;
    if (rs.interactive !== undefined) {
      if (!isPlainObject(rs.interactive)) {
        errors.push("scenes.interactive harus berupa objek.");
      } else {
        interactive = {
          enabled: validateDraftBooleanField(
            rs.interactive.enabled,
            false,
            "scenes.interactive.enabled",
            errors,
          ),
          question: validateOptionalTextField(
            rs.interactive.question,
            { label: "Pertanyaan interaktif (interactive.question)", min: 0, max: 100, allowUndefined: true },
            errors,
          ),
          yesLabel: validateOptionalTextField(
            rs.interactive.yesLabel,
            { label: "Label tombol ya (interactive.yesLabel)", min: 0, max: 24, allowUndefined: true },
            errors,
          ),
          noLabel: validateOptionalTextField(
            rs.interactive.noLabel,
            { label: "Label tombol tidak (interactive.noLabel)", min: 0, max: 24, allowUndefined: true },
            errors,
          ),
          afterYes: validateOptionalTextField(
            rs.interactive.afterYes,
            { label: "Pesan setelah ya (interactive.afterYes)", min: 0, max: 120, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let closing = defaults.closing;
    if (rs.closing !== undefined) {
      if (!isPlainObject(rs.closing)) {
        errors.push("scenes.closing harus berupa objek.");
      } else {
        closing = {
          headline: validateOptionalTextField(
            rs.closing.headline,
            { label: "Judul penutup (closing.headline)", min: 0, max: 50, allowUndefined: true },
            errors,
          ),
          date: validateOptionalTextField(
            rs.closing.date,
            { label: "Tanggal penutup (closing.date)", min: 0, max: 30, allowUndefined: true },
            errors,
          ),
          message: validateOptionalTextField(
            rs.closing.message,
            { label: "Pesan penutup (closing.message)", min: 0, max: 120, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    scenes = {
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

  return finalizeDraftResult(
    { meta, recipient, sender, music, photos, scenes },
    errors,
  );
}

/**
 * Memvalidasi konten draf parsial greeting-lite untuk aksi saveOrder.
 */
export function validateGreetingLiteDraftContent(
  raw: unknown,
  opts?: { allowedAssetIds?: ReadonlySet<string> },
): GreetingLiteValidationResult {
  const envelope = validateDraftCommonEnvelope(
    raw,
    "greeting-lite",
    MAX_GREETING_LITE_PHOTOS,
    opts,
  );
  if (!envelope.ok) {
    return envelope;
  }

  const { rawObj, errors, meta, recipient, sender, music, photos } = envelope;
  const defaults = createDefaultGreetingLiteDraftContent().scenes;
  let scenes: GreetingLiteScenes;

  if (rawObj.scenes === undefined) {
    scenes = defaults;
  } else if (!isPlainObject(rawObj.scenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    scenes = defaults;
  } else {
    const rs = rawObj.scenes;

    let occasion: GreetingOccasion = defaults.occasion;
    if (rs.occasion !== undefined) {
      if (
        typeof rs.occasion !== "string" ||
        !(GREETING_OCCASIONS as readonly string[]).includes(rs.occasion)
      ) {
        errors.push(
          `scenes.occasion harus salah satu dari: ${GREETING_OCCASIONS.join(", ")}.`,
        );
      } else {
        occasion = rs.occasion as GreetingOccasion;
      }
    }

    let cover = defaults.cover;
    if (rs.cover !== undefined) {
      if (!isPlainObject(rs.cover)) {
        errors.push("scenes.cover harus berupa objek.");
      } else {
        cover = {
          title: validateOptionalTextField(
            rs.cover.title,
            { label: "Judul sampul (cover.title)", min: 0, max: 50, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let message = defaults.message;
    if (rs.message !== undefined) {
      if (!isPlainObject(rs.message)) {
        errors.push("scenes.message harus berupa objek.");
      } else {
        message = {
          text: validateOptionalTextField(
            rs.message.text,
            { label: "Pesan utama (message.text)", min: 0, max: 900, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    let photosScene = defaults.photos;
    if (rs.photos !== undefined) {
      if (!isPlainObject(rs.photos)) {
        errors.push("scenes.photos harus berupa objek.");
      } else {
        photosScene = {
          enabled: validateDraftBooleanField(
            rs.photos.enabled,
            false,
            "scenes.photos.enabled",
            errors,
          ),
        };
      }
    }

    let closing = defaults.closing;
    if (rs.closing !== undefined) {
      if (!isPlainObject(rs.closing)) {
        errors.push("scenes.closing harus berupa objek.");
      } else {
        closing = {
          text: validateOptionalTextField(
            rs.closing.text,
            { label: "Pesan penutup (closing.text)", min: 0, max: 100, allowUndefined: true },
            errors,
          ),
          signature: validateOptionalTextField(
            rs.closing.signature,
            { label: "Tanda tangan penutup (closing.signature)", min: 0, max: 60, allowUndefined: true },
            errors,
          ),
        };
      }
    }

    scenes = {
      occasion,
      cover,
      message,
      photos: photosScene,
      closing,
    };
  }

  return finalizeDraftResult(
    { meta, recipient, sender, music, photos, scenes },
    errors,
  );
}

/**
 * Dispatcher validasi konten draf untuk semua template yang dapat dipesan.
 */
export function validateDraftContent(
  templateId: string,
  raw: unknown,
  opts?: { allowedAssetIds?: ReadonlySet<string> },
): { ok: true; value: AnyGiftContent } | { ok: false; errors: string[] } {
  switch (templateId) {
    case "birthday-story":
      return validateBirthdayStoryDraftContent(raw, opts);
    case "anniversary":
      return validateAnniversaryDraftContent(raw, opts);
    case "greeting-lite":
      return validateGreetingLiteDraftContent(raw, opts);
    default:
      return {
        ok: false,
        errors: [`Template "${templateId}" tidak dikenal.`],
      };
  }
}
