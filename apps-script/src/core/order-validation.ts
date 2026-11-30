import { validateAndNormalizeEmbedUrl } from "./embed";
import {
  type BirthdayStoryGiftContent,
  type BirthdayStoryMeta,
  type BirthdayStoryMusic,
  type BirthdayStoryPhoto,
  type BirthdayStoryQuizQuestion,
  type BirthdayStoryScenes,
  type BirthdayStoryValidationResult,
  MAX_CONTENT_JSON_CHARS,
} from "./gift-validation";

export const ORDERABLE_TEMPLATE_IDS = ["birthday-story"] as const;

export type OrderableTemplateId = (typeof ORDERABLE_TEMPLATE_IDS)[number];

export const MAX_BUYER_NAME_LENGTH = 60;
export const MIN_ORDER_PASSWORD_LENGTH = 4;
export const MAX_ORDER_PASSWORD_LENGTH = 60;
export const MAX_PASSWORD_HINT_LENGTH = 80;

const MAX_PHOTOS = 12;
const MAX_INTRO_LINES = 4;
const MAX_QUIZ_QUESTIONS = 5;
const MAX_QUIZ_OPTIONS = 4;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_TOTAL_CHARS = 1500;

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

function validateDraftMeta(
  rawMeta: unknown,
  errors: string[],
): BirthdayStoryMeta {
  if (rawMeta === undefined) {
    return { templateId: "birthday-story", schemaVersion: 1, lang: "id" };
  }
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

function validateDraftPhotos(
  rawPhotos: unknown,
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

/**
 * Memvalidasi konten draf parsial birthday-story untuk aksi saveOrder.
 * Mengizinkan field teks kosong saat draf belum lengkap, namun menegakkan batas
 * tipe, panjang maksimum, ukuran JSON <= 50.000 karakter, assetId milik order, dan embedUrl valid.
 */
export function validateBirthdayStoryDraftContent(
  raw: unknown,
  opts?: { allowedAssetIds?: ReadonlySet<string> },
): BirthdayStoryValidationResult {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Konten draf gift harus berupa objek JSON."],
    };
  }

  const errors: string[] = [];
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

  const meta = validateDraftMeta(raw.meta, errors);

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
  const validatedPhotos = validateDraftPhotos(
    raw.photos,
    opts?.allowedAssetIds,
    errors,
  );
  const photoCount = validatedPhotos !== null ? validatedPhotos.length : null;

  let scenes: BirthdayStoryScenes;
  if (raw.scenes === undefined) {
    scenes = createDefaultBirthdayStoryDraftContent().scenes;
  } else if (!isPlainObject(raw.scenes)) {
    errors.push("Bagian scenes harus berupa objek.");
    scenes = createDefaultBirthdayStoryDraftContent().scenes;
  } else {
    scenes = {
      intro: validateDraftIntroScene(raw.scenes.intro, errors),
      quiz: validateDraftQuizScene(raw.scenes.quiz, errors),
      letter: validateDraftLetterScene(raw.scenes.letter, errors),
      finale: validateDraftFinaleScene(raw.scenes.finale, photoCount, errors),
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
