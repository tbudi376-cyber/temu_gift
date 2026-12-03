"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ExternalLink,
  Eye,
  EyeOff,
  LoaderCircle,
  Plus,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { CustomSlugField } from "@/components/order/CustomSlugField";
import { MusicPicker } from "@/components/order/MusicPicker";
import {
  PhotoUploader,
  type OrderPhotoItem,
} from "@/components/order/PhotoUploader";
import { TermsSummaryModal } from "@/components/order/TermsSummaryModal";
import { ThemePicker } from "@/components/order/ThemePicker";
import { giftApi } from "@/lib/api";
import type {
  GiftMusicConfig,
  OrderStatus,
  PublicMusicTrack,
  SaveOrderInput,
} from "@/lib/api/types";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";
import {
  MAX_BUYER_NAME_LENGTH,
  MAX_ORDER_PASSWORD_LENGTH,
  MAX_PASSWORD_HINT_LENGTH,
  buyerContactSchema,
  buyerNameSchema,
  buyerWhatsappSchema,
  customSlugSchema,
  formatRupiah,
  hasFormulaTriggerPrefix,
  normalizeWhatsappNumber,
  orderPasswordSchema,
  orderSubmitSchema,
  themeConfigSchema,
} from "@/lib/order-schema";
import { normalizeSlugInput, validateCustomSlug } from "@/lib/slug";
import type { GiftThemeConfig } from "@/lib/themes";
import {
  birthdayStoryContentSchema,
  type BirthdayStoryContent,
} from "@/templates/birthday-story/schema";
import type {
  FormFieldDefinition,
  FormStepDefinition,
  TemplateDefinition,
} from "@/templates/types";

export interface DynamicFormProps {
  template: TemplateDefinition<BirthdayStoryContent>;
  mode?: "buyer" | "admin";
  orderCode: string;
  manageToken?: string;
  adminSig?: string;
  initialContent: BirthdayStoryContent;
  initialTheme: GiftThemeConfig;
  initialBuyerName: string;
  initialBuyerWhatsapp: string;
  initialCustomSlug: string;
  initialHasPassword: boolean;
  initialPasswordHint: string;
  initialPhotos: Array<{ assetId: string; caption: string }>;
  initialPhotoUrls: Record<string, string>;
  musicTracks: PublicMusicTrack[];
  priceIdr: number;
  orderStatus: OrderStatus;
  termsVersion?: string;
  onOrderMutated?: (updated: {
    status?: OrderStatus;
    updatedAt?: string;
    hasPassword?: boolean;
    customSlug?: string;
  }) => void;
  onSubmitSuccess: (result: {
    orderCode: string;
    manageToken: string;
    buyerWhatsapp: string;
    priceIdr: number;
    draftExpiresAt: string;
    status: OrderStatus;
  }) => void;
}

type AutosaveState =
  | { kind: "idle" }
  | { kind: "dirty" }
  | { kind: "saving" }
  | { kind: "saved"; savedAtLabel: string }
  | { kind: "invalid"; message: string }
  | { kind: "error"; message: string };

interface LocalDraftCache {
  version: 1;
  updatedAt: number;
  syncedToServer: boolean;
  content: BirthdayStoryContent;
  theme: GiftThemeConfig;
  buyerName: string;
  buyerWhatsapp: string;
  customSlug: string;
  passwordHint: string;
}

interface ValidationIssue {
  stepId: string;
  message: string;
}

const AUTOSAVE_DEBOUNCE_MS = 1500;
const MAX_INTRO_LINES = 4;
const MAX_INTRO_LINE_CHARS = 60;
const MAX_QUIZ_QUESTIONS = 5;
const MIN_QUIZ_OPTIONS = 2;
const MAX_QUIZ_OPTIONS = 4;
const MAX_QUIZ_QUESTION_CHARS = 120;
const MAX_QUIZ_OPTION_CHARS = 60;
const MAX_LETTER_PARAGRAPHS = 8;
const MAX_LETTER_PARAGRAPH_CHARS = 400;
const MAX_LETTER_TOTAL_CHARS = 1500;
const MAX_LETTER_SIGNATURE_CHARS = 60;
const DEFAULT_FINALE_HEADLINE = "Selamat Ulang Tahun!";

const ADMIN_STRICT_STATUSES = new Set<OrderStatus>([
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
]);

const STEP_SHORT_LABELS: Record<string, string> = {
  identitas: "Identitas",
  "pembuka-kuis": "Pembuka & Kuis",
  "surat-penutup": "Surat & Penutup",
  foto: "Foto",
  "gaya-musik": "Tema & Musik",
  "privasi-kirim": "Privasi & Kirim",
};

function getDraftCacheKey(orderCode: string): string {
  return `twg_draft_cache_${orderCode}`;
}

function formatSavedTime(isoOrDate?: string | Date): string {
  const date =
    isoOrDate instanceof Date
      ? isoOrDate
      : isoOrDate
        ? new Date(isoOrDate)
        : new Date();
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${hours}.${minutes}`;
}

function toBirthdayMusic(config: GiftMusicConfig): BirthdayStoryContent["music"] {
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

function toGiftMusicConfig(
  music: BirthdayStoryContent["music"],
): GiftMusicConfig {
  if (music.mode === "library") {
    return { mode: "library", trackId: music.trackId };
  }
  if (music.mode === "embed") {
    return { mode: "embed", embedUrl: music.embedUrl };
  }
  return { mode: "none" };
}

function createEmptyQuizQuestion() {
  return {
    q: "",
    options: ["", ""],
    correctIndex: 0,
  };
}

function normalizeInitialContent(
  raw: BirthdayStoryContent | null | undefined,
  initialPhotos: OrderPhotoItem[],
  orderStatus: OrderStatus,
): BirthdayStoryContent {
  const sourcePhotos =
    initialPhotos.length > 0
      ? initialPhotos
      : Array.isArray(raw?.photos)
        ? raw.photos
        : [];
  const photos: OrderPhotoItem[] = sourcePhotos
    .filter(
      (item): item is OrderPhotoItem =>
        Boolean(item) &&
        typeof item.assetId === "string" &&
        item.assetId.trim().length > 0,
    )
    .slice(0, 12)
    .map((item) => ({
      assetId: item.assetId,
      caption: typeof item.caption === "string" ? item.caption : "",
    }));

  const rawIntroLines = Array.isArray(raw?.scenes?.intro?.lines)
    ? raw.scenes.intro.lines
        .filter((line): line is string => typeof line === "string")
        .slice(0, MAX_INTRO_LINES)
    : [];
  const introLines = rawIntroLines.length > 0 ? rawIntroLines : [""];

  const quizEnabled = Boolean(raw?.scenes?.quiz?.enabled);
  const rawQuestions = Array.isArray(raw?.scenes?.quiz?.questions)
    ? raw.scenes.quiz.questions.slice(0, MAX_QUIZ_QUESTIONS).map((item) => {
        const rawOptions = Array.isArray(item?.options)
          ? item.options
              .filter((opt): opt is string => typeof opt === "string")
              .slice(0, MAX_QUIZ_OPTIONS)
          : [];
        const options =
          rawOptions.length >= MIN_QUIZ_OPTIONS
            ? rawOptions
            : [...rawOptions, ...Array(MIN_QUIZ_OPTIONS - rawOptions.length).fill("")];
        const rawCorrect =
          typeof item?.correctIndex === "number" &&
          Number.isInteger(item.correctIndex)
            ? item.correctIndex
            : 0;
        const correctIndex = Math.min(
          Math.max(0, rawCorrect),
          options.length - 1,
        );
        return {
          q: typeof item?.q === "string" ? item.q : "",
          options,
          correctIndex,
        };
      })
    : [];
  const quizQuestions =
    quizEnabled && rawQuestions.length === 0
      ? [createEmptyQuizQuestion()]
      : rawQuestions;

  const letterEnabled = Boolean(raw?.scenes?.letter?.enabled);
  const rawParagraphs = Array.isArray(raw?.scenes?.letter?.paragraphs)
    ? raw.scenes.letter.paragraphs
        .filter((p): p is string => typeof p === "string")
        .slice(0, MAX_LETTER_PARAGRAPHS)
    : [];
  const letterParagraphs =
    letterEnabled && rawParagraphs.length === 0 ? [""] : rawParagraphs;

  const rawHeadline =
    typeof raw?.scenes?.finale?.headline === "string"
      ? raw.scenes.finale.headline
      : "";
  const headline =
    orderStatus === "draft" && rawHeadline.trim().length === 0
      ? DEFAULT_FINALE_HEADLINE
      : rawHeadline;

  const rawPolaroidIndex =
    typeof raw?.scenes?.finale?.polaroidPhotoIndex === "number" &&
    Number.isInteger(raw.scenes.finale.polaroidPhotoIndex)
      ? raw.scenes.finale.polaroidPhotoIndex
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
      name: typeof raw?.recipient?.name === "string" ? raw.recipient.name : "",
      nickname:
        typeof raw?.recipient?.nickname === "string"
          ? raw.recipient.nickname
          : "",
    },
    sender: {
      name: typeof raw?.sender?.name === "string" ? raw.sender.name : "",
    },
    music: raw?.music ? toBirthdayMusic(raw.music) : { mode: "none" },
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
        signature:
          typeof raw?.scenes?.letter?.signature === "string"
            ? raw.scenes.letter.signature
            : "",
      },
      finale: {
        headline,
        polaroidPhotoIndex,
        polaroidCaption:
          typeof raw?.scenes?.finale?.polaroidCaption === "string"
            ? raw.scenes.finale.polaroidCaption
            : "",
      },
    },
  };
}

function prepareContentForPayload(
  content: BirthdayStoryContent,
): BirthdayStoryContent {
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

function readLocalDraftCache(orderCode: string): LocalDraftCache | null {
  if (typeof window === "undefined" || !orderCode.trim()) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getDraftCacheKey(orderCode));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDraftCache>;
    const themeCheck = themeConfigSchema.safeParse(parsed?.theme);
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.updatedAt === "number" &&
      parsed.content &&
      themeCheck.success
    ) {
      return {
        ...parsed,
        theme: themeCheck.data,
        buyerName: typeof parsed.buyerName === "string" ? parsed.buyerName : "",
        buyerWhatsapp:
          typeof parsed.buyerWhatsapp === "string" ? parsed.buyerWhatsapp : "",
        customSlug:
          typeof parsed.customSlug === "string" ? parsed.customSlug : "",
        passwordHint:
          typeof parsed.passwordHint === "string" ? parsed.passwordHint : "",
        syncedToServer: Boolean(parsed.syncedToServer),
      } as LocalDraftCache;
    }
  } catch {
    return null;
  }
  return null;
}

function writeLocalDraftCache(orderCode: string, data: LocalDraftCache): void {
  if (typeof window === "undefined" || !orderCode.trim()) {
    return;
  }
  try {
    window.localStorage.setItem(
      getDraftCacheKey(orderCode),
      JSON.stringify(data),
    );
  } catch {
    // Abaikan kuota/pembatasan localStorage (mis. mode privat peramban)
  }
}

function clearLocalDraftCache(orderCode: string): void {
  if (typeof window === "undefined" || !orderCode.trim()) {
    return;
  }
  try {
    window.localStorage.removeItem(getDraftCacheKey(orderCode));
  } catch {
    // Abaikan error storage
  }
}

function getLetterTotalChars(paragraphs: string[]): number {
  return paragraphs.reduce((sum, p) => sum + p.trim().length, 0);
}

function mapZodPathToStepId(path: PropertyKey[]): string {
  const first = String(path[0] ?? "");
  const second = String(path[1] ?? "");
  if (first === "recipient" || first === "sender") {
    return "identitas";
  }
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
  return "identitas";
}

function getTextFieldValue(
  content: BirthdayStoryContent,
  fieldName: string,
): string {
  switch (fieldName) {
    case "recipient.name":
      return content.recipient.name;
    case "recipient.nickname":
      return content.recipient.nickname;
    case "sender.name":
      return content.sender.name;
    case "scenes.finale.headline":
      return content.scenes.finale.headline;
    case "scenes.finale.polaroidCaption":
      return content.scenes.finale.polaroidCaption;
    default:
      return "";
  }
}

function updateTextFieldValue(
  content: BirthdayStoryContent,
  fieldName: string,
  nextValue: string,
): BirthdayStoryContent {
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

/**
 * Formulir pemesanan dan pengeditan dinamis berbasis definisi formSteps template,
 * lengkap dengan validasi bertahap, autosave draf, cadangan localStorage, dan pratinjau cepat.
 */
export function DynamicForm({
  template,
  mode = "buyer",
  orderCode,
  manageToken = "",
  adminSig = "",
  initialContent,
  initialTheme,
  initialBuyerName,
  initialBuyerWhatsapp,
  initialCustomSlug,
  initialHasPassword,
  initialPasswordHint,
  initialPhotos,
  initialPhotoUrls,
  musicTracks,
  priceIdr,
  orderStatus,
  termsVersion,
  onOrderMutated,
  onSubmitSuccess,
}: DynamicFormProps) {
  const formId = useId();
  const formTopRef = useRef<HTMLDivElement | null>(null);
  const errorAlertRef = useRef<HTMLDivElement | null>(null);

  const visibleSteps = useMemo<readonly FormStepDefinition[]>(
    () =>
      template.formSteps.filter(
        (step) => mode !== "admin" || step.adminEditable !== false,
      ),
    [template.formSteps, mode],
  );

  const normalizedInitial = useMemo(
    () => normalizeInitialContent(initialContent, initialPhotos, orderStatus),
    [initialContent, initialPhotos, orderStatus],
  );

  const [stepIndex, setStepIndex] = useState(0);
  const [content, setContent] = useState<BirthdayStoryContent>(normalizedInitial);
  const [photoUrls, setPhotoUrls] =
    useState<Record<string, string>>(initialPhotoUrls);
  const [theme, setTheme] = useState<GiftThemeConfig>(initialTheme);
  const [buyerName, setBuyerName] = useState(initialBuyerName);
  const [buyerWhatsapp, setBuyerWhatsapp] = useState(initialBuyerWhatsapp);
  const [customSlug, setCustomSlug] = useState(initialCustomSlug);
  const [hasPassword, setHasPassword] = useState(initialHasPassword);
  const [password, setPassword] = useState("");
  const [passwordHint, setPasswordHint] = useState(initialPasswordHint);
  const [clearPassword, setClearPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(
    orderStatus === "awaiting_payment",
  );
  const [honeypot, setHoneypot] = useState("");

  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autosaveState, setAutosaveState] = useState<AutosaveState>({
    kind: "idle",
  });
  const [validationIssues, setValidationIssues] = useState<ValidationIssue[]>(
    [],
  );
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [restoredLocalCache, setRestoredLocalCache] = useState(false);

  const isMountedRef = useRef(true);
  const saveSeqRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const hasCheckedLocalCacheRef = useRef(false);

  const buildSnapshotString = useCallback(
    (snap: {
      content: BirthdayStoryContent;
      theme: GiftThemeConfig;
      buyerName: string;
      buyerWhatsapp: string;
      customSlug: string;
      passwordHint: string;
    }) =>
      JSON.stringify({
        content: prepareContentForPayload(snap.content),
        theme: snap.theme,
        buyerName: snap.buyerName,
        buyerWhatsapp: snap.buyerWhatsapp,
        customSlug: snap.customSlug,
        passwordHint: snap.passwordHint,
      }),
    [],
  );

  const initialSnapshotString = useMemo(
    () =>
      buildSnapshotString({
        content: normalizedInitial,
        theme: initialTheme,
        buyerName: initialBuyerName,
        buyerWhatsapp: initialBuyerWhatsapp,
        customSlug: initialCustomSlug,
        passwordHint: initialPasswordHint,
      }),
    [
      buildSnapshotString,
      normalizedInitial,
      initialTheme,
      initialBuyerName,
      initialBuyerWhatsapp,
      initialCustomSlug,
      initialPasswordHint,
    ],
  );

  const lastSyncedSnapshotRef = useRef<string>(initialSnapshotString);
  const latestSnapshotRef = useRef<string>(initialSnapshotString);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Pulihkan draf lokal yang belum sempat tersinkron ke server bila pembeli memuat ulang halaman.
  useEffect(() => {
    if (hasCheckedLocalCacheRef.current || mode === "admin") {
      return;
    }

    const cached = readLocalDraftCache(orderCode);
    if (!cached || cached.syncedToServer) {
      hasCheckedLocalCacheRef.current = true;
      return;
    }

    const captionMap = new Map(
      (cached.content.photos ?? []).map((item) => [item.assetId, item.caption]),
    );
    const mergedPhotos: OrderPhotoItem[] = normalizedInitial.photos.map(
      (photo) => ({
        assetId: photo.assetId,
        caption: captionMap.get(photo.assetId) ?? photo.caption,
      }),
    );

    const restoredContent = normalizeInitialContent(
      {
        ...cached.content,
        photos: mergedPhotos,
      },
      mergedPhotos,
      orderStatus,
    );

    const timerId = window.setTimeout(() => {
      if (!isMountedRef.current) {
        return;
      }
      hasCheckedLocalCacheRef.current = true;
      setContent(restoredContent);
      setTheme(cached.theme);
      setBuyerName(cached.buyerName);
      setBuyerWhatsapp(cached.buyerWhatsapp);
      setCustomSlug(cached.customSlug);
      setPasswordHint(cached.passwordHint);
      setRestoredLocalCache(true);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [mode, orderCode, normalizedInitial.photos, orderStatus]);

  const currentSnapshotString = useMemo(
    () =>
      buildSnapshotString({
        content,
        theme,
        buyerName,
        buyerWhatsapp,
        customSlug,
        passwordHint,
      }),
    [
      buildSnapshotString,
      content,
      theme,
      buyerName,
      buyerWhatsapp,
      customSlug,
      passwordHint,
    ],
  );

  useEffect(() => {
    latestSnapshotRef.current = currentSnapshotString;
  }, [currentSnapshotString]);

  const safeStepIndex = Math.min(
    Math.max(0, stepIndex),
    Math.max(0, visibleSteps.length - 1),
  );
  const currentStep = visibleSteps[safeStepIndex];
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = safeStepIndex === visibleSteps.length - 1;
  const isAwaitingPayment = orderStatus === "awaiting_payment";
  const isStrictSaveMode =
    mode === "admin"
      ? ADMIN_STRICT_STATUSES.has(orderStatus)
      : isAwaitingPayment;
  const hasCredential = Boolean(manageToken.trim() || adminSig.trim());
  const hasPendingPasswordChange =
    clearPassword || password.length > 0;

  const previewHref =
    mode === "admin"
      ? orderCode && adminSig.trim()
        ? `/preview/${encodeURIComponent(orderCode)}?a=${encodeURIComponent(adminSig.trim())}`
        : ""
      : orderCode && manageToken.trim()
        ? `/preview/${encodeURIComponent(orderCode)}?t=${encodeURIComponent(manageToken.trim())}`
        : "";

  const activeLibraryTracks = useMemo(
    () => musicTracks.filter((track) => track.isActive !== false),
    [musicTracks],
  );

  const scrollToTopOfForm = useCallback(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    formTopRef.current?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  const focusErrorBanner = useCallback(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      errorAlertRef.current?.focus();
      errorAlertRef.current?.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "nearest",
      });
    }, 20);
  }, []);

  const validateFullStrict = useCallback(
    (opts: {
      requireAcceptedTerms: boolean;
      requireBuyerContact?: boolean;
    }): {
      ok: true;
      parsedContent: BirthdayStoryContent;
      parsedTheme: GiftThemeConfig;
      parsedBuyerName: string;
      parsedBuyerWhatsapp: string;
      parsedCustomSlug: string;
      parsedPassword: string;
      parsedPasswordHint: string;
    } | {
      ok: false;
      issues: ValidationIssue[];
    } => {
      const preparedContent = prepareContentForPayload(content);
      const normalizedSlugInput = customSlug.trim()
        ? normalizeSlugInput(customSlug)
        : "";
      const effectivePassword = clearPassword ? "" : password;
      const effectiveHint = clearPassword ? "" : passwordHint;
      const requireBuyerContact =
        opts.requireBuyerContact ?? mode !== "admin";

      if (opts.requireAcceptedTerms) {
        const submitRes = orderSubmitSchema.safeParse({
          buyerName,
          buyerWhatsapp,
          content: preparedContent,
          theme,
          customSlug: normalizedSlugInput,
          password: effectivePassword,
          passwordHint: effectiveHint,
          acceptedTerms,
        });

        if (!submitRes.success) {
          const issues: ValidationIssue[] = submitRes.error.issues.map(
            (issue) => {
              const path =
                issue.path[0] === "content" ? issue.path.slice(1) : issue.path;
              return {
                stepId: mapZodPathToStepId(path),
                message: issue.message,
              };
            },
          );
          return { ok: false, issues };
        }

        return {
          ok: true,
          parsedContent: submitRes.data.content,
          parsedTheme: submitRes.data.theme,
          parsedBuyerName: submitRes.data.buyerName,
          parsedBuyerWhatsapp: submitRes.data.buyerWhatsapp,
          parsedCustomSlug: submitRes.data.customSlug,
          parsedPassword: submitRes.data.password,
          parsedPasswordHint: submitRes.data.passwordHint,
        };
      }

      const issues: ValidationIssue[] = [];
      const contentRes = birthdayStoryContentSchema.safeParse(preparedContent);
      if (!contentRes.success) {
        for (const issue of contentRes.error.issues) {
          issues.push({
            stepId: mapZodPathToStepId(issue.path),
            message: issue.message,
          });
        }
      }

      const themeRes = themeConfigSchema.safeParse(theme);
      if (!themeRes.success) {
        for (const issue of themeRes.error.issues) {
          issues.push({
            stepId: "gaya-musik",
            message: issue.message,
          });
        }
      }

      if (mode === "admin") {
        if (issues.length > 0 || !contentRes.success || !themeRes.success) {
          return { ok: false, issues };
        }

        return {
          ok: true,
          parsedContent: contentRes.data,
          parsedTheme: themeRes.data,
          parsedBuyerName: "",
          parsedBuyerWhatsapp: "",
          parsedCustomSlug: "",
          parsedPassword: "",
          parsedPasswordHint: "",
        };
      }

      let parsedBuyerName = "";
      let parsedBuyerWhatsapp = "";
      if (requireBuyerContact) {
        const contactRes = buyerContactSchema.safeParse({
          buyerName,
          buyerWhatsapp,
        });
        if (!contactRes.success) {
          for (const issue of contactRes.error.issues) {
            issues.push({
              stepId: "privasi-kirim",
              message: issue.message,
            });
          }
        } else {
          parsedBuyerName = contactRes.data.buyerName;
          parsedBuyerWhatsapp = contactRes.data.buyerWhatsapp;
        }
      } else {
        if (
          buyerName.trim().length > 0 ||
          hasFormulaTriggerPrefix(buyerName)
        ) {
          const nameRes = buyerNameSchema.safeParse(buyerName);
          if (!nameRes.success) {
            for (const issue of nameRes.error.issues) {
              issues.push({
                stepId: "privasi-kirim",
                message: issue.message,
              });
            }
          } else {
            parsedBuyerName = nameRes.data;
          }
        }

        if (buyerWhatsapp.trim().length > 0) {
          const waRes = buyerWhatsappSchema.safeParse(buyerWhatsapp);
          if (!waRes.success) {
            for (const issue of waRes.error.issues) {
              issues.push({
                stepId: "privasi-kirim",
                message: issue.message,
              });
            }
          } else {
            parsedBuyerWhatsapp = waRes.data;
          }
        }
      }

      const slugRes = customSlugSchema.safeParse(normalizedSlugInput);
      if (!slugRes.success) {
        for (const issue of slugRes.error.issues) {
          issues.push({
            stepId: "privasi-kirim",
            message: issue.message,
          });
        }
      }

      const passwordRes = orderPasswordSchema.safeParse({
        password: effectivePassword,
        passwordHint: effectiveHint,
      });
      if (!passwordRes.success) {
        for (const issue of passwordRes.error.issues) {
          issues.push({
            stepId: "privasi-kirim",
            message: issue.message,
          });
        }
      }

      if (
        issues.length > 0 ||
        !contentRes.success ||
        !themeRes.success ||
        !slugRes.success ||
        !passwordRes.success
      ) {
        return { ok: false, issues };
      }

      return {
        ok: true,
        parsedContent: contentRes.data,
        parsedTheme: themeRes.data,
        parsedBuyerName,
        parsedBuyerWhatsapp,
        parsedCustomSlug: slugRes.data,
        parsedPassword: passwordRes.data.password,
        parsedPasswordHint: passwordRes.data.passwordHint,
      };
    },
    [
      acceptedTerms,
      buyerName,
      buyerWhatsapp,
      clearPassword,
      content,
      customSlug,
      mode,
      password,
      passwordHint,
      theme,
    ],
  );

  const validateStep = useCallback(
    (stepId: string): ValidationIssue[] => {
      const issues: ValidationIssue[] = [];

      if (stepId === "identitas") {
        if (content.recipient.name.trim().length === 0) {
          issues.push({
            stepId,
            message: "Nama penerima tidak boleh kosong.",
          });
        } else if (content.recipient.name.trim().length > 40) {
          issues.push({
            stepId,
            message: "Nama penerima maksimal 40 karakter.",
          });
        }
        if (content.recipient.nickname.trim().length > 30) {
          issues.push({
            stepId,
            message: "Nama panggilan penerima maksimal 30 karakter.",
          });
        }
        if (content.sender.name.trim().length === 0) {
          issues.push({
            stepId,
            message: "Nama pengirim tidak boleh kosong.",
          });
        } else if (content.sender.name.trim().length > 40) {
          issues.push({
            stepId,
            message: "Nama pengirim maksimal 40 karakter.",
          });
        }
      }

      if (stepId === "pembuka-kuis") {
        const trimmedLines = content.scenes.intro.lines.map((line) =>
          line.trim(),
        );
        if (trimmedLines.length === 0 || !trimmedLines.some((l) => l.length > 0)) {
          issues.push({
            stepId,
            message:
              "Isi minimal satu baris teks pembuka yang tidak kosong.",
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

      if (stepId === "gaya-musik") {
        const themeRes = themeConfigSchema.safeParse(theme);
        if (!themeRes.success) {
          issues.push({
            stepId,
            message:
              themeRes.error.issues[0]?.message ?? "Konfigurasi tema tidak valid.",
          });
        }

        if (content.music.mode === "library") {
          const selectedTrackId = content.music.trackId;
          if (selectedTrackId.trim().length === 0) {
            issues.push({
              stepId,
              message:
                "Pilih satu lagu dari daftar, atau ganti ke Tanpa Musik / Tautan Spotify & YouTube.",
            });
          } else if (
            activeLibraryTracks.length > 0 &&
            !activeLibraryTracks.some(
              (track) => track.trackId === selectedTrackId,
            )
          ) {
            issues.push({
              stepId,
              message:
                "Lagu yang dipilih sudah tidak tersedia. Pilih lagu lain dari daftar.",
            });
          }
        } else if (content.music.mode === "embed") {
          const embedResult = validateAndNormalizeEmbedUrl(
            content.music.embedUrl,
          );
          if (!embedResult.ok) {
            issues.push({
              stepId,
              message: embedResult.error,
            });
          }
        }
      }

      if (stepId === "privasi-kirim") {
        if (!clearPassword) {
          const pwRes = orderPasswordSchema.safeParse({
            password,
            passwordHint,
          });
          if (!pwRes.success) {
            for (const issue of pwRes.error.issues) {
              issues.push({ stepId, message: issue.message });
            }
          }
        }

        const normalizedSlugInput = customSlug.trim()
          ? normalizeSlugInput(customSlug)
          : "";
        const slugRes = customSlugSchema.safeParse(normalizedSlugInput);
        if (!slugRes.success) {
          for (const issue of slugRes.error.issues) {
            issues.push({ stepId, message: issue.message });
          }
        }

        const contactRes = buyerContactSchema.safeParse({
          buyerName,
          buyerWhatsapp,
        });
        if (!contactRes.success) {
          for (const issue of contactRes.error.issues) {
            issues.push({ stepId, message: issue.message });
          }
        }

        if (!isAwaitingPayment && !acceptedTerms) {
          issues.push({
            stepId,
            message:
              "Anda wajib menyetujui Syarat Layanan dan Kebijakan Privasi sebelum mengirim order.",
          });
        }
      }

      return issues;
    },
    [
      acceptedTerms,
      activeLibraryTracks,
      buyerName,
      buyerWhatsapp,
      clearPassword,
      content,
      customSlug,
      isAwaitingPayment,
      password,
      passwordHint,
      theme,
    ],
  );

  const persistSaveOrder = useCallback(
    async (options: {
      trigger: "autosave" | "manual";
      includePasswordMutation: boolean;
    }): Promise<boolean> => {
      const cleanToken = manageToken.trim();
      const cleanAdminSig = adminSig.trim();
      if (!orderCode.trim() || !hasCredential) {
        return false;
      }

      const authPayload =
        mode === "admin" && cleanAdminSig
          ? { adminSig: cleanAdminSig }
          : cleanAdminSig
            ? { adminSig: cleanAdminSig }
            : { token: cleanToken };

      const snapshotBeingSaved = currentSnapshotString;
      let payload: SaveOrderInput;

      if (isStrictSaveMode) {
        const strictCheck = validateFullStrict({
          requireAcceptedTerms: false,
          requireBuyerContact: mode !== "admin",
        });
        if (!strictCheck.ok) {
          const firstMsg =
            strictCheck.issues[0]?.message ??
            "Masih ada isian wajib yang belum lengkap.";
          setAutosaveState({
            kind: "invalid",
            message: `Perubahan belum disimpan ke server: ${firstMsg}`,
          });
          if (options.trigger === "manual") {
            setValidationIssues(strictCheck.issues);
            setActionNotice(null);
            focusErrorBanner();
          }
          return false;
        }

        payload =
          mode === "admin"
            ? {
                orderCode,
                ...authPayload,
                theme: strictCheck.parsedTheme,
                content: strictCheck.parsedContent as unknown as Record<
                  string,
                  unknown
                >,
              }
            : {
                orderCode,
                ...authPayload,
                buyerName: strictCheck.parsedBuyerName,
                buyerWhatsapp: strictCheck.parsedBuyerWhatsapp,
                theme: strictCheck.parsedTheme,
                content: strictCheck.parsedContent as unknown as Record<
                  string,
                  unknown
                >,
                customSlug: strictCheck.parsedCustomSlug,
                ...(options.includePasswordMutation && clearPassword
                  ? { clearPassword: true }
                  : options.includePasswordMutation && strictCheck.parsedPassword
                    ? {
                        password: strictCheck.parsedPassword,
                        passwordHint: strictCheck.parsedPasswordHint,
                      }
                    : !clearPassword
                      ? { passwordHint: strictCheck.parsedPasswordHint }
                      : {}),
              };
      } else {
        const preparedContent = prepareContentForPayload(content);

        if (
          preparedContent.music.mode === "embed" &&
          preparedContent.music.embedUrl.trim().length > 0
        ) {
          const embedCheck = validateAndNormalizeEmbedUrl(
            preparedContent.music.embedUrl,
          );
          if (!embedCheck.ok) {
            if (options.trigger === "autosave") {
              setAutosaveState({
                kind: "invalid",
                message:
                  "Draf belum disimpan otomatis: periksa format tautan musik Spotify/YouTube.",
              });
              return false;
            }
            setValidationIssues([
              { stepId: "gaya-musik", message: embedCheck.error },
            ]);
            focusErrorBanner();
            return false;
          }
        }

        if (mode === "admin") {
          payload = {
            orderCode,
            ...authPayload,
            theme,
            content: preparedContent as unknown as Record<string, unknown>,
          };
        } else {
          if (options.includePasswordMutation && !clearPassword) {
            const pwCheck = orderPasswordSchema.safeParse({
              password,
              passwordHint,
            });
            if (!pwCheck.success) {
              setValidationIssues(
                pwCheck.error.issues.map((issue) => ({
                  stepId: "privasi-kirim",
                  message: issue.message,
                })),
              );
              focusErrorBanner();
              return false;
            }
          }

          const trimmedWa = buyerWhatsapp.trim();
          const normalizedWa = trimmedWa
            ? normalizeWhatsappNumber(trimmedWa)
            : "";
          if (
            options.trigger === "manual" &&
            trimmedWa.length > 0 &&
            !normalizedWa
          ) {
            setValidationIssues([
              {
                stepId: "privasi-kirim",
                message:
                  "Nomor WhatsApp tidak valid. Gunakan nomor Indonesia (contoh: 081234567890).",
              },
            ]);
            focusErrorBanner();
            return false;
          }

          const trimmedSlug = customSlug.trim();
          const normalizedSlug = trimmedSlug
            ? normalizeSlugInput(trimmedSlug)
            : "";
          const slugCheck = normalizedSlug
            ? validateCustomSlug(normalizedSlug)
            : null;
          if (options.trigger === "manual" && slugCheck && !slugCheck.ok) {
            setValidationIssues([
              { stepId: "privasi-kirim", message: slugCheck.error },
            ]);
            focusErrorBanner();
            return false;
          }

          payload = {
            orderCode,
            ...authPayload,
            theme,
            content: preparedContent as unknown as Record<string, unknown>,
            ...(buyerName.trim().length <= MAX_BUYER_NAME_LENGTH
              ? { buyerName: buyerName.trim() }
              : {}),
            ...(trimmedWa.length === 0
              ? { buyerWhatsapp: "" }
              : normalizedWa
                ? { buyerWhatsapp: normalizedWa }
                : {}),
            ...(trimmedSlug.length === 0
              ? { customSlug: "" }
              : slugCheck?.ok
                ? { customSlug: slugCheck.slug }
                : {}),
            ...(options.includePasswordMutation && clearPassword
              ? { clearPassword: true }
              : options.includePasswordMutation && password.length > 0
                ? {
                    password,
                    passwordHint: passwordHint.trim(),
                  }
                : !clearPassword &&
                    passwordHint.trim().length <= MAX_PASSWORD_HINT_LENGTH
                  ? { passwordHint: passwordHint.trim() }
                  : {}),
          };
        }
      }

      const seq = ++saveSeqRef.current;
      setAutosaveState({ kind: "saving" });
      if (options.trigger === "manual") {
        setValidationIssues([]);
        setActionNotice(null);
      }

      const response = await giftApi.saveOrder(payload);

      if (!isMountedRef.current || seq !== saveSeqRef.current) {
        return false;
      }

      if (!response.ok) {
        setAutosaveState({
          kind: "error",
          message: response.error.message,
        });
        if (options.trigger === "manual") {
          setValidationIssues([
            {
              stepId: currentStep?.id ?? "identitas",
              message: response.error.message,
            },
          ]);
          focusErrorBanner();
        }
        return false;
      }

      const nextPasswordHint = options.includePasswordMutation
        ? response.data.passwordHint
        : passwordHint;
      const syncedSnapshot =
        options.includePasswordMutation && nextPasswordHint !== passwordHint
          ? buildSnapshotString({
              content,
              theme,
              buyerName,
              buyerWhatsapp,
              customSlug,
              passwordHint: nextPasswordHint,
            })
          : snapshotBeingSaved;
      const hasNewerLocalEdits =
        latestSnapshotRef.current !== snapshotBeingSaved;

      lastSyncedSnapshotRef.current = syncedSnapshot;
      setHasPassword(response.data.hasPassword);
      if (options.includePasswordMutation) {
        setPassword("");
        setClearPassword(false);
        if (!hasNewerLocalEdits || clearPassword) {
          setPasswordHint(response.data.passwordHint);
        }
      }

      if (!hasNewerLocalEdits) {
        if (mode !== "admin") {
          writeLocalDraftCache(orderCode, {
            version: 1,
            updatedAt: Date.now(),
            syncedToServer: true,
            content,
            theme,
            buyerName,
            buyerWhatsapp,
            customSlug,
            passwordHint: nextPasswordHint,
          });
        }

        const savedAtLabel = formatSavedTime(response.data.updatedAt);
        setAutosaveState({
          kind: "saved",
          savedAtLabel,
        });
      } else {
        setAutosaveState({ kind: "dirty" });
      }

      if (options.trigger === "manual") {
        setActionNotice(
          isAwaitingPayment || mode === "admin"
            ? "Perubahan order berhasil disimpan."
            : "Draf order berhasil disimpan.",
        );
      }

      onOrderMutated?.({
        status: response.data.status as OrderStatus,
        updatedAt: response.data.updatedAt,
        hasPassword: response.data.hasPassword,
        customSlug: response.data.customSlug,
      });

      return true;
    },
    [
      adminSig,
      buildSnapshotString,
      buyerName,
      buyerWhatsapp,
      clearPassword,
      content,
      currentSnapshotString,
      currentStep?.id,
      customSlug,
      focusErrorBanner,
      hasCredential,
      isAwaitingPayment,
      isStrictSaveMode,
      manageToken,
      mode,
      onOrderMutated,
      orderCode,
      password,
      passwordHint,
      theme,
      validateFullStrict,
    ],
  );

  // Simpan cadangan lokal & jadwalkan autosave debounce setiap ada perubahan isian.
  useEffect(() => {
    if (currentSnapshotString === lastSyncedSnapshotRef.current) {
      return;
    }

    if (mode !== "admin") {
      writeLocalDraftCache(orderCode, {
        version: 1,
        updatedAt: Date.now(),
        syncedToServer: false,
        content,
        theme,
        buyerName,
        buyerWhatsapp,
        customSlug,
        passwordHint,
      });
    }

    if (isPhotoUploading || isSubmitting) {
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    const markDirtyTimer = window.setTimeout(() => {
      if (isMountedRef.current) {
        setAutosaveState((prev) =>
          prev.kind === "saving" ? prev : { kind: "dirty" },
        );
      }
    }, 0);

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void persistSaveOrder({
        trigger: "autosave",
        includePasswordMutation: false,
      });
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(markDirtyTimer);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    buyerName,
    buyerWhatsapp,
    content,
    currentSnapshotString,
    customSlug,
    isPhotoUploading,
    isSubmitting,
    mode,
    orderCode,
    passwordHint,
    persistSaveOrder,
    theme,
  ]);

  const handleManualSave = async () => {
    if (isPhotoUploading) {
      setValidationIssues([
        {
          stepId: "foto",
          message:
            "Tunggu hingga unggahan atau penghapusan foto selesai sebelum menyimpan.",
        },
      ]);
      focusErrorBanner();
      return;
    }
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    await persistSaveOrder({
      trigger: "manual",
      includePasswordMutation: true,
    });
  };

  const handleGoToStep = (nextIndex: number) => {
    setValidationIssues([]);
    setActionNotice(null);
    setStepIndex(
      Math.min(Math.max(0, nextIndex), Math.max(0, visibleSteps.length - 1)),
    );
    scrollToTopOfForm();
  };

  const handleNextStep = () => {
    if (!currentStep) {
      return;
    }
    const issues = validateStep(currentStep.id);
    if (issues.length > 0) {
      setValidationIssues(issues);
      setActionNotice(null);
      focusErrorBanner();
      return;
    }
    setValidationIssues([]);
    setActionNotice(null);
    setStepIndex((prev) => Math.min(prev + 1, visibleSteps.length - 1));
    scrollToTopOfForm();
  };

  const handlePrevStep = () => {
    setValidationIssues([]);
    setActionNotice(null);
    setStepIndex((prev) => Math.max(prev - 1, 0));
    scrollToTopOfForm();
  };

  const handleFinalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isLastStep) {
      handleNextStep();
      return;
    }

    if (honeypot.trim().length > 0) {
      setValidationIssues([
        {
          stepId: currentStep?.id ?? "privasi-kirim",
          message: "Permintaan tidak dapat diproses. Silakan muat ulang halaman.",
        },
      ]);
      focusErrorBanner();
      return;
    }

    if (isPhotoUploading) {
      setValidationIssues([
        {
          stepId: "foto",
          message:
            "Masih ada foto yang sedang diunggah atau dihapus. Tunggu hingga selesai sebelum melanjutkan.",
        },
      ]);
      focusErrorBanner();
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (isAwaitingPayment || mode === "admin") {
      setIsSubmitting(true);
      try {
        await persistSaveOrder({
          trigger: "manual",
          includePasswordMutation: mode !== "admin",
        });
      } finally {
        if (isMountedRef.current) {
          setIsSubmitting(false);
        }
      }
      return;
    }

    const strictCheck = validateFullStrict({ requireAcceptedTerms: true });
    if (!strictCheck.ok) {
      setValidationIssues(strictCheck.issues);
      setActionNotice(null);
      focusErrorBanner();
      return;
    }

    setValidationIssues([]);
    setActionNotice(null);
    setIsSubmitting(true);

    try {
      const response = await giftApi.submitOrder({
        orderCode,
        token: manageToken,
        acceptedTerms: true,
        buyerName: strictCheck.parsedBuyerName,
        buyerWhatsapp: strictCheck.parsedBuyerWhatsapp,
        theme: strictCheck.parsedTheme,
        content: strictCheck.parsedContent as unknown as Record<
          string,
          unknown
        >,
        customSlug: strictCheck.parsedCustomSlug,
        ...(clearPassword
          ? { clearPassword: true }
          : strictCheck.parsedPassword
            ? {
                password: strictCheck.parsedPassword,
                passwordHint: strictCheck.parsedPasswordHint,
              }
            : { passwordHint: strictCheck.parsedPasswordHint }),
      });

      if (!isMountedRef.current) {
        return;
      }

      if (!response.ok) {
        setValidationIssues([
          {
            stepId: currentStep?.id ?? "privasi-kirim",
            message: response.error.message,
          },
        ]);
        focusErrorBanner();
        return;
      }

      clearLocalDraftCache(orderCode);
      lastSyncedSnapshotRef.current = currentSnapshotString;
      const nextHasPassword = clearPassword
        ? false
        : strictCheck.parsedPassword.length > 0 || hasPassword;
      setHasPassword(nextHasPassword);
      setPassword("");
      if (clearPassword) {
        setPasswordHint("");
      }
      setClearPassword(false);

      onOrderMutated?.({
        status: response.data.status,
        updatedAt: response.data.updatedAt,
        hasPassword: nextHasPassword,
        customSlug: strictCheck.parsedCustomSlug,
      });

      onSubmitSuccess({
        orderCode: response.data.orderCode,
        manageToken,
        buyerWhatsapp: strictCheck.parsedBuyerWhatsapp,
        priceIdr: response.data.priceIdr,
        draftExpiresAt: response.data.draftExpiresAt,
        status: response.data.status,
      });
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  const handlePhotosChange = useCallback(
    (
      nextPhotos: OrderPhotoItem[],
      nextPhotoUrls: Record<string, string>,
    ) => {
      setPhotoUrls(nextPhotoUrls);
      setContent((prev) => {
        const currentPolaroid = prev.scenes.finale.polaroidPhotoIndex;
        const clampedPolaroid =
          nextPhotos.length === 0
            ? 0
            : Math.min(Math.max(0, currentPolaroid), nextPhotos.length - 1);
        return {
          ...prev,
          photos: nextPhotos,
          scenes: {
            ...prev.scenes,
            finale: {
              ...prev.scenes.finale,
              polaroidPhotoIndex: clampedPolaroid,
            },
          },
        };
      });
    },
    [],
  );

  const handlePolaroidIndexChange = useCallback((nextIndex: number) => {
    setContent((prev) => ({
      ...prev,
      scenes: {
        ...prev.scenes,
        finale: {
          ...prev.scenes.finale,
          polaroidPhotoIndex: Math.max(0, nextIndex),
        },
      },
    }));
  }, []);

  const firstErrorStepTarget = useMemo(() => {
    if (validationIssues.length === 0 || !currentStep) {
      return null;
    }
    const offStepIssue = validationIssues.find(
      (issue) => issue.stepId !== currentStep.id,
    );
    if (!offStepIssue) {
      return null;
    }
    const targetIdx = visibleSteps.findIndex(
      (step) => step.id === offStepIssue.stepId,
    );
    if (targetIdx < 0) {
      return null;
    }
    return {
      index: targetIdx,
      step: visibleSteps[targetIdx],
    };
  }, [currentStep, validationIssues, visibleSteps]);

  const renderField = (field: FormFieldDefinition) => {
    const fieldId = `${formId}-${field.id}`;
    const helperId = `${fieldId}-helper`;

    switch (field.type) {
      case "text":
      case "textarea": {
        const value = getTextFieldValue(content, field.name);
        const maxLength = field.maxLength;
        const isTextarea = field.type === "textarea";

        return (
          <div key={field.id} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor={fieldId}
                className="text-sm font-semibold text-[var(--text)]"
              >
                {field.label}
                {field.required ? (
                  <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                    *
                  </span>
                ) : null}
              </label>
              {maxLength ? (
                <span className="text-xs text-[var(--muted)]">
                  {value.length}/{maxLength}
                </span>
              ) : null}
            </div>

            {isTextarea ? (
              <textarea
                id={fieldId}
                rows={3}
                value={value}
                onChange={(event) =>
                  setContent((prev) =>
                    updateTextFieldValue(prev, field.name, event.target.value),
                  )
                }
                maxLength={maxLength}
                placeholder={field.placeholder}
                required={field.required}
                aria-describedby={field.helperText ? helperId : undefined}
                className="min-h-[96px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
            ) : (
              <input
                id={fieldId}
                type="text"
                value={value}
                onChange={(event) =>
                  setContent((prev) =>
                    updateTextFieldValue(prev, field.name, event.target.value),
                  )
                }
                maxLength={maxLength}
                placeholder={field.placeholder}
                required={field.required}
                aria-describedby={field.helperText ? helperId : undefined}
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
            )}

            {field.helperText ? (
              <p
                id={helperId}
                className="text-xs leading-relaxed text-[var(--muted)]"
              >
                {field.helperText}
              </p>
            ) : null}
          </div>
        );
      }

      case "intro_lines": {
        const lines = content.scenes.intro.lines;
        const maxItems = field.maxItems ?? MAX_INTRO_LINES;
        const maxLength = field.maxLength ?? MAX_INTRO_LINE_CHARS;

        return (
          <fieldset key={field.id} className="space-y-3">
            <legend className="text-sm font-semibold text-[var(--text)]">
              {field.label}
              <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                *
              </span>
            </legend>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              {field.helperText ? (
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {field.helperText}
                </p>
              ) : (
                <span />
              )}
              <span className="text-xs font-medium text-[var(--muted)]">
                {lines.length}/{maxItems} baris
              </span>
            </div>

            <div className="space-y-2.5">
              {lines.map((line, idx) => {
                const lineInputId = `${fieldId}-line-${idx}`;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={lineInputId}
                        className="text-xs font-medium text-[var(--muted)]"
                      >
                        Baris {idx + 1}
                      </label>
                      <span className="text-xs text-[var(--muted)]">
                        {line.length}/{maxLength}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id={lineInputId}
                        type="text"
                        value={line}
                        onChange={(event) => {
                          const nextVal = event.target.value;
                          setContent((prev) => ({
                            ...prev,
                            scenes: {
                              ...prev.scenes,
                              intro: {
                                lines: prev.scenes.intro.lines.map((item, i) =>
                                  i === idx ? nextVal : item,
                                ),
                              },
                            },
                          }));
                        }}
                        maxLength={maxLength}
                        placeholder={
                          idx === 0
                            ? field.placeholder ?? "Contoh: Hai Sari..."
                            : "Kosongkan bila ingin memberi jeda antar kalimat"
                        }
                        className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      />
                      {lines.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setContent((prev) => ({
                              ...prev,
                              scenes: {
                                ...prev.scenes,
                                intro: {
                                  lines: prev.scenes.intro.lines.filter(
                                    (_, i) => i !== idx,
                                  ),
                                },
                              },
                            }));
                          }}
                          aria-label={`Hapus baris pembuka ke-${idx + 1}`}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {lines.length < maxItems ? (
              <button
                type="button"
                onClick={() => {
                  setContent((prev) => ({
                    ...prev,
                    scenes: {
                      ...prev.scenes,
                      intro: {
                        lines: [...prev.scenes.intro.lines, ""],
                      },
                    },
                  }));
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Tambah Baris Pembuka</span>
              </button>
            ) : null}
          </fieldset>
        );
      }

      case "quiz_editor": {
        const quiz = content.scenes.quiz;
        const maxQuestions = field.maxItems ?? MAX_QUIZ_QUESTIONS;
        const maxQuestionChars = field.maxLength ?? MAX_QUIZ_QUESTION_CHARS;

        return (
          <div key={field.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-[var(--text)]">
                  {field.label}
                </p>
                {field.helperText ? (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {field.helperText}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={quiz.enabled}
                aria-label="Tampilkan scene kuis"
                onClick={() => {
                  setContent((prev) => {
                    const nextEnabled = !prev.scenes.quiz.enabled;
                    const nextQuestions =
                      nextEnabled && prev.scenes.quiz.questions.length === 0
                        ? [createEmptyQuizQuestion()]
                        : prev.scenes.quiz.questions;
                    return {
                      ...prev,
                      scenes: {
                        ...prev.scenes,
                        quiz: {
                          enabled: nextEnabled,
                          questions: nextQuestions,
                        },
                      },
                    };
                  });
                }}
                className={[
                  "inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  quiz.enabled
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  className={[
                    "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
                    quiz.enabled
                      ? "border-[var(--on-primary)]/40 bg-[var(--on-primary)]/25"
                      : "border-[var(--muted)]/70 bg-[var(--bg)]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "inline-block h-3.5 w-3.5 rounded-full transition-transform motion-reduce:transition-none",
                      quiz.enabled
                        ? "translate-x-[18px] bg-[var(--on-primary)]"
                        : "translate-x-0.5 bg-[var(--muted)]",
                    ].join(" ")}
                  />
                </span>
                <span>{quiz.enabled ? "Kuis Aktif" : "Aktifkan Kuis"}</span>
              </button>
            </div>

            {!quiz.enabled ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
                Scene kuis sedang dimatikan dan tidak akan tampil pada gift. Anda dapat mengaktifkannya kapan saja.
              </p>
            ) : (
              <div className="space-y-4">
                {quiz.questions.map((question, qIdx) => {
                  const qInputId = `${fieldId}-q-${qIdx}`;
                  return (
                    <div
                      key={qIdx}
                      className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--text)]">
                          Pertanyaan {qIdx + 1} dari {quiz.questions.length}
                        </span>
                        <button
                          type="button"
                          disabled={quiz.questions.length <= 1}
                          onClick={() => {
                            setContent((prev) => ({
                              ...prev,
                              scenes: {
                                ...prev.scenes,
                                quiz: {
                                  ...prev.scenes.quiz,
                                  questions: prev.scenes.quiz.questions.filter(
                                    (_, i) => i !== qIdx,
                                  ),
                                },
                              },
                            }));
                          }}
                          aria-label={`Hapus pertanyaan kuis ke-${qIdx + 1}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus Soal</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={qInputId}
                            className="text-xs font-medium text-[var(--muted)]"
                          >
                            Teks Pertanyaan
                          </label>
                          <span className="text-xs text-[var(--muted)]">
                            {question.q.length}/{maxQuestionChars}
                          </span>
                        </div>
                        <input
                          id={qInputId}
                          type="text"
                          value={question.q}
                          onChange={(event) => {
                            const nextQ = event.target.value;
                            setContent((prev) => ({
                              ...prev,
                              scenes: {
                                ...prev.scenes,
                                quiz: {
                                  ...prev.scenes.quiz,
                                  questions: prev.scenes.quiz.questions.map(
                                    (item, i) =>
                                      i === qIdx ? { ...item, q: nextQ } : item,
                                  ),
                                },
                              },
                            }));
                          }}
                          maxLength={maxQuestionChars}
                          placeholder="Contoh: Di mana pertama kali kita minum kopi bareng?"
                          className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        />
                      </div>

                      <fieldset className="space-y-2">
                        <legend className="text-xs font-medium text-[var(--muted)]">
                          Opsi Jawaban (pilih satu sebagai jawaban benar)
                        </legend>

                        <div className="space-y-2">
                          {question.options.map((option, optIdx) => {
                            const isCorrect = question.correctIndex === optIdx;
                            const optInputId = `${fieldId}-q-${qIdx}-opt-${optIdx}`;
                            return (
                              <div
                                key={optIdx}
                                className="flex items-center gap-2"
                              >
                                <button
                                  type="button"
                                  aria-pressed={isCorrect}
                                  aria-label={`Tandai opsi ${optIdx + 1} pada pertanyaan ${qIdx + 1} sebagai jawaban benar`}
                                  onClick={() => {
                                    setContent((prev) => ({
                                      ...prev,
                                      scenes: {
                                        ...prev.scenes,
                                        quiz: {
                                          ...prev.scenes.quiz,
                                          questions:
                                            prev.scenes.quiz.questions.map(
                                              (item, i) =>
                                                i === qIdx
                                                  ? {
                                                      ...item,
                                                      correctIndex: optIdx,
                                                    }
                                                  : item,
                                            ),
                                        },
                                      },
                                    }));
                                  }}
                                  className={[
                                    "inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                                    isCorrect
                                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                                      : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)]",
                                  ].join(" ")}
                                >
                                  <Check
                                    className={
                                      isCorrect
                                        ? "h-4 w-4"
                                        : "h-4 w-4 opacity-30"
                                    }
                                    aria-hidden="true"
                                  />
                                </button>

                                <div className="min-w-0 flex-1">
                                  <label htmlFor={optInputId} className="sr-only">
                                    Opsi {optIdx + 1} untuk pertanyaan {qIdx + 1}
                                  </label>
                                  <input
                                    id={optInputId}
                                    type="text"
                                    value={option}
                                    onChange={(event) => {
                                      const nextOpt = event.target.value;
                                      setContent((prev) => ({
                                        ...prev,
                                        scenes: {
                                          ...prev.scenes,
                                          quiz: {
                                            ...prev.scenes.quiz,
                                            questions:
                                              prev.scenes.quiz.questions.map(
                                                (item, i) =>
                                                  i === qIdx
                                                    ? {
                                                        ...item,
                                                        options:
                                                          item.options.map(
                                                            (o, oi) =>
                                                              oi === optIdx
                                                                ? nextOpt
                                                                : o,
                                                          ),
                                                      }
                                                    : item,
                                              ),
                                          },
                                        },
                                      }));
                                    }}
                                    maxLength={MAX_QUIZ_OPTION_CHARS}
                                    placeholder={`Opsi ${optIdx + 1}${isCorrect ? " (jawaban benar)" : ""}`}
                                    className="min-h-[44px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3.5 py-2 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                                  />
                                </div>

                                {question.options.length > MIN_QUIZ_OPTIONS ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setContent((prev) => ({
                                        ...prev,
                                        scenes: {
                                          ...prev.scenes,
                                          quiz: {
                                            ...prev.scenes.quiz,
                                            questions:
                                              prev.scenes.quiz.questions.map(
                                                (item, i) => {
                                                  if (i !== qIdx) {
                                                    return item;
                                                  }
                                                  const nextOptions =
                                                    item.options.filter(
                                                      (_, oi) => oi !== optIdx,
                                                    );
                                                  let nextCorrect =
                                                    item.correctIndex;
                                                  if (optIdx === nextCorrect) {
                                                    nextCorrect = 0;
                                                  } else if (
                                                    optIdx < nextCorrect
                                                  ) {
                                                    nextCorrect -= 1;
                                                  }
                                                  nextCorrect = Math.min(
                                                    nextCorrect,
                                                    nextOptions.length - 1,
                                                  );
                                                  return {
                                                    ...item,
                                                    options: nextOptions,
                                                    correctIndex: nextCorrect,
                                                  };
                                                },
                                              ),
                                          },
                                        },
                                      }));
                                    }}
                                    aria-label={`Hapus opsi ${optIdx + 1} pada pertanyaan ${qIdx + 1}`}
                                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                                  >
                                    <Trash2
                                      className="h-4 w-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>

                        {question.options.length < MAX_QUIZ_OPTIONS ? (
                          <button
                            type="button"
                            onClick={() => {
                              setContent((prev) => ({
                                ...prev,
                                scenes: {
                                  ...prev.scenes,
                                  quiz: {
                                    ...prev.scenes.quiz,
                                    questions: prev.scenes.quiz.questions.map(
                                      (item, i) =>
                                        i === qIdx
                                          ? {
                                              ...item,
                                              options: [...item.options, ""],
                                            }
                                          : item,
                                    ),
                                  },
                                },
                              }));
                            }}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tambah Opsi Jawaban</span>
                          </button>
                        ) : null}
                      </fieldset>
                    </div>
                  );
                })}

                {quiz.questions.length < maxQuestions ? (
                  <button
                    type="button"
                    onClick={() => {
                      setContent((prev) => ({
                        ...prev,
                        scenes: {
                          ...prev.scenes,
                          quiz: {
                            ...prev.scenes.quiz,
                            questions: [
                              ...prev.scenes.quiz.questions,
                              createEmptyQuizQuestion(),
                            ],
                          },
                        },
                      }));
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Tambah Pertanyaan ({quiz.questions.length}/{maxQuestions})
                    </span>
                  </button>
                ) : null}
              </div>
            )}
          </div>
        );
      }

      case "letter_editor": {
        const letter = content.scenes.letter;
        const maxParagraphs = field.maxItems ?? MAX_LETTER_PARAGRAPHS;
        const maxParagraphChars =
          field.maxLength ?? MAX_LETTER_PARAGRAPH_CHARS;
        const totalChars = getLetterTotalChars(letter.paragraphs);
        const isOverTotal = totalChars > MAX_LETTER_TOTAL_CHARS;
        const signatureInputId = `${fieldId}-signature`;

        return (
          <div key={field.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-[var(--text)]">
                  {field.label}
                </p>
                {field.helperText ? (
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {field.helperText}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={letter.enabled}
                aria-label="Tampilkan scene surat"
                onClick={() => {
                  setContent((prev) => {
                    const nextEnabled = !prev.scenes.letter.enabled;
                    const nextParagraphs =
                      nextEnabled && prev.scenes.letter.paragraphs.length === 0
                        ? [""]
                        : prev.scenes.letter.paragraphs;
                    return {
                      ...prev,
                      scenes: {
                        ...prev.scenes,
                        letter: {
                          ...prev.scenes.letter,
                          enabled: nextEnabled,
                          paragraphs: nextParagraphs,
                        },
                      },
                    };
                  });
                }}
                className={[
                  "inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  letter.enabled
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  className={[
                    "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
                    letter.enabled
                      ? "border-[var(--on-primary)]/40 bg-[var(--on-primary)]/25"
                      : "border-[var(--muted)]/70 bg-[var(--bg)]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "inline-block h-3.5 w-3.5 rounded-full transition-transform motion-reduce:transition-none",
                      letter.enabled
                        ? "translate-x-[18px] bg-[var(--on-primary)]"
                        : "translate-x-0.5 bg-[var(--muted)]",
                    ].join(" ")}
                  />
                </span>
                <span>{letter.enabled ? "Surat Aktif" : "Aktifkan Surat"}</span>
              </button>
            </div>

            {!letter.enabled ? (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
                Scene surat sedang dimatikan. Aktifkan kembali bila Anda ingin menyertakan pesan pribadi.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-[var(--muted)]">
                    Total karakter seluruh paragraf surat
                  </span>
                  <span
                    className={[
                      "font-semibold",
                      isOverTotal
                        ? "text-[var(--primary)]"
                        : "text-[var(--text)]",
                    ].join(" ")}
                  >
                    {totalChars}/{MAX_LETTER_TOTAL_CHARS} karakter
                    {isOverTotal ? " (melebihi batas)" : ""}
                  </span>
                </div>

                <div className="space-y-3">
                  {letter.paragraphs.map((paragraph, pIdx) => {
                    const paragraphId = `${fieldId}-p-${pIdx}`;
                    return (
                      <div key={pIdx} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={paragraphId}
                            className="text-xs font-medium text-[var(--muted)]"
                          >
                            Paragraf {pIdx + 1}
                          </label>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-[var(--muted)]">
                              {paragraph.length}/{maxParagraphChars}
                            </span>
                            {letter.paragraphs.length > 1 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setContent((prev) => ({
                                    ...prev,
                                    scenes: {
                                      ...prev.scenes,
                                      letter: {
                                        ...prev.scenes.letter,
                                        paragraphs:
                                          prev.scenes.letter.paragraphs.filter(
                                            (_, i) => i !== pIdx,
                                          ),
                                      },
                                    },
                                  }));
                                }}
                                aria-label={`Hapus paragraf surat ke-${pIdx + 1}`}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <textarea
                          id={paragraphId}
                          rows={3}
                          value={paragraph}
                          onChange={(event) => {
                            const nextVal = event.target.value;
                            setContent((prev) => ({
                              ...prev,
                              scenes: {
                                ...prev.scenes,
                                letter: {
                                  ...prev.scenes.letter,
                                  paragraphs: prev.scenes.letter.paragraphs.map(
                                    (item, i) => (i === pIdx ? nextVal : item),
                                  ),
                                },
                              },
                            }));
                          }}
                          maxLength={maxParagraphChars}
                          placeholder={`Tulis isi paragraf ${pIdx + 1}...`}
                          className="min-h-[104px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        />
                      </div>
                    );
                  })}
                </div>

                {letter.paragraphs.length < maxParagraphs ? (
                  <button
                    type="button"
                    onClick={() => {
                      setContent((prev) => ({
                        ...prev,
                        scenes: {
                          ...prev.scenes,
                          letter: {
                            ...prev.scenes.letter,
                            paragraphs: [...prev.scenes.letter.paragraphs, ""],
                          },
                        },
                      }));
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Tambah Paragraf ({letter.paragraphs.length}/
                      {maxParagraphs})
                    </span>
                  </button>
                ) : null}

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={signatureInputId}
                      className="text-sm font-medium text-[var(--text)]"
                    >
                      Tanda Tangan Surat (Opsional)
                    </label>
                    <span className="text-xs text-[var(--muted)]">
                      {letter.signature.length}/{MAX_LETTER_SIGNATURE_CHARS}
                    </span>
                  </div>
                  <input
                    id={signatureInputId}
                    type="text"
                    value={letter.signature}
                    onChange={(event) => {
                      const nextSig = event.target.value;
                      setContent((prev) => ({
                        ...prev,
                        scenes: {
                          ...prev.scenes,
                          letter: {
                            ...prev.scenes.letter,
                            signature: nextSig,
                          },
                        },
                      }));
                    }}
                    maxLength={MAX_LETTER_SIGNATURE_CHARS}
                    placeholder="Contoh: Sahabatmu, Bimo"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  />
                </div>
              </div>
            )}
          </div>
        );
      }

      case "photo_gallery": {
        return (
          <div key={field.id} className="space-y-2">
            <p className="text-sm font-semibold text-[var(--text)]">
              {field.label}
            </p>
            {field.helperText ? (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {field.helperText}
              </p>
            ) : null}
          </div>
        );
      }

      case "theme_picker": {
        return (
          <div key={field.id} className="space-y-2">
            <ThemePicker id={fieldId} value={theme} onChange={setTheme} />
          </div>
        );
      }

      case "music_picker": {
        return (
          <div key={field.id} className="space-y-2">
            <p className="text-sm font-semibold text-[var(--text)]">
              {field.label}
            </p>
            {field.helperText ? (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {field.helperText}
              </p>
            ) : null}
            <MusicPicker
              id={fieldId}
              value={toGiftMusicConfig(content.music)}
              onChange={(nextMusic) => {
                setContent((prev) => ({
                  ...prev,
                  music: toBirthdayMusic(nextMusic),
                }));
              }}
              tracks={activeLibraryTracks}
            />
          </div>
        );
      }

      case "password_pair": {
        const pwInputId = `${fieldId}-password`;
        const hintInputId = `${fieldId}-hint`;
        return (
          <div key={field.id} className="space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text)]">
                {field.label}
              </p>
              {field.helperText ? (
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {field.helperText}
                </p>
              ) : null}
            </div>

            {hasPassword ? (
              <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-[var(--text)]">
                  {clearPassword
                    ? "Kata sandi lama akan dihapus saat Anda menekan Simpan atau Kirim."
                    : "Gift ini sudah dilindungi kata sandi. Biarkan kolom kata sandi baru kosong jika tidak ingin menggantinya."}
                </p>
                <button
                  type="button"
                  aria-pressed={clearPassword}
                  onClick={() => {
                    setClearPassword((prev) => {
                      const next = !prev;
                      if (next) {
                        setPassword("");
                      }
                      return next;
                    });
                  }}
                  className={[
                    "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                    clearPassword
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                  ].join(" ")}
                >
                  {clearPassword ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Batalkan Hapus Sandi</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus Kata Sandi</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor={pwInputId}
                className="block text-sm font-medium text-[var(--text)]"
              >
                {hasPassword ? "Kata Sandi Baru (Opsional)" : "Kata Sandi (Opsional)"}
              </label>
              <div className="relative flex items-center">
                <input
                  id={pwInputId}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={clearPassword}
                  maxLength={MAX_ORDER_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  placeholder={
                    hasPassword
                      ? "Isi bila ingin mengganti kata sandi"
                      : "Minimal 4 karakter, atau biarkan kosong"
                  }
                  className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] py-3 pr-12 pl-4 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={clearPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {hasPendingPasswordChange ? (
                <p className="text-xs text-[var(--muted)]">
                  Perubahan kata sandi diterapkan saat Anda menekan tombol simpan atau kirim.
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={hintInputId}
                  className="text-sm font-medium text-[var(--text)]"
                >
                  Petunjuk Kata Sandi (Opsional)
                </label>
                <span className="text-xs text-[var(--muted)]">
                  {passwordHint.length}/{MAX_PASSWORD_HINT_LENGTH}
                </span>
              </div>
              <input
                id={hintInputId}
                type="text"
                value={passwordHint}
                onChange={(event) => setPasswordHint(event.target.value)}
                disabled={clearPassword}
                maxLength={MAX_PASSWORD_HINT_LENGTH}
                placeholder="Contoh: Tanggal pertama kali kita bertemu (DDMM)"
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>
        );
      }

      case "custom_slug": {
        return (
          <div key={field.id} className="space-y-2">
            <label
              htmlFor={fieldId}
              className="block text-sm font-semibold text-[var(--text)]"
            >
              {field.label}
            </label>
            {field.helperText ? (
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {field.helperText}
              </p>
            ) : null}
            <CustomSlugField
              id={fieldId}
              value={customSlug}
              onChange={setCustomSlug}
              orderCode={orderCode}
              manageToken={manageToken}
              adminSig={adminSig}
              placeholder={field.placeholder}
            />
          </div>
        );
      }

      case "buyer_contact": {
        const buyerNameId = `${fieldId}-name`;
        const buyerWaId = `${fieldId}-wa`;
        const normalizedWaPreview = buyerWhatsapp.trim()
          ? normalizeWhatsappNumber(buyerWhatsapp)
          : "";

        return (
          <div key={field.id} className="space-y-3.5">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text)]">
                {field.label}
                <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                  *
                </span>
              </p>
              {field.helperText ? (
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {field.helperText}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={buyerNameId}
                  className="text-sm font-medium text-[var(--text)]"
                >
                  Nama Pembeli
                  <span
                    className="ml-1 text-[var(--primary)]"
                    aria-hidden="true"
                  >
                    *
                  </span>
                </label>
                <span className="text-xs text-[var(--muted)]">
                  {buyerName.length}/{MAX_BUYER_NAME_LENGTH}
                </span>
              </div>
              <input
                id={buyerNameId}
                type="text"
                value={buyerName}
                onChange={(event) => setBuyerName(event.target.value)}
                maxLength={MAX_BUYER_NAME_LENGTH}
                autoComplete="name"
                required
                placeholder="Nama lengkap atau panggilan Anda"
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={buyerWaId}
                className="block text-sm font-medium text-[var(--text)]"
              >
                Nomor WhatsApp Pembeli
                <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={buyerWaId}
                type="tel"
                inputMode="tel"
                value={buyerWhatsapp}
                onChange={(event) => setBuyerWhatsapp(event.target.value)}
                autoComplete="tel"
                required
                placeholder="Contoh: 081234567890"
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
              {normalizedWaPreview ? (
                <p className="text-xs text-[var(--muted)]">
                  Format tersimpan: +{normalizedWaPreview}
                </p>
              ) : (
                <p className="text-xs text-[var(--muted)]">
                  Gunakan nomor Indonesia aktif (diawali 08 atau 62).
                </p>
              )}
            </div>
          </div>
        );
      }

      case "terms_acceptance": {
        const checkboxId = `${fieldId}-checkbox`;
        return (
          <div key={field.id} className="space-y-3">
            <p className="text-sm font-semibold text-[var(--text)]">
              {field.label}
              {!isAwaitingPayment ? (
                <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                  *
                </span>
              ) : null}
            </p>

            {isAwaitingPayment ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)]">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span>
                  Anda telah menyetujui Syarat Layanan dan Kebijakan Privasi saat mengirim order ini.
                </span>
              </div>
            ) : (
              <label
                htmlFor={checkboxId}
                className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]"
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) => setAcceptedTerms(event.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
                />
                <span>
                  Saya telah memeriksa isi gift dan menyetujui Syarat Layanan serta Kebijakan Privasi Temu Waktu Gift.
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsTermsModalOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Baca Ringkasan Syarat &amp; Privasi</span>
              </button>

              {field.helperText ? (
                <p className="text-xs leading-relaxed text-[var(--muted)]">
                  {field.helperText}
                </p>
              ) : null}
            </div>
          </div>
        );
      }

      // Field khusus template baru (diimplementasikan penuh di Task 7)
      case "timeline_editor":
      case "gallery_toggle":
      case "letter_text_editor":
      case "interactive_editor":
      case "occasion_picker":
      case "photos_toggle":
        return null;

      default: {
        const exhaustiveCheck: never = field.type;
        return exhaustiveCheck;
      }
    }
  };

  if (!currentStep) {
    return null;
  }

  const isPhotoStepActive = currentStep.fields.some(
    (field) => field.type === "photo_gallery",
  );
  const photoStepField = template.formSteps
    .flatMap((step) => step.fields)
    .find((field) => field.type === "photo_gallery");
  const maxPhotos = photoStepField?.maxItems ?? template.maxPhotos;

  return (
    <div ref={formTopRef} className="mx-auto w-full max-w-2xl space-y-5">
      {/* Bilah status autosave, simpan manual, dan tombol preview cepat */}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          aria-live="polite"
          className="flex min-w-0 items-center gap-2 text-sm text-[var(--muted)]"
        >
          {autosaveState.kind === "saving" ? (
            <>
              <LoaderCircle
                className="h-4 w-4 shrink-0 text-[var(--primary)] motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span>
                {isAwaitingPayment || mode === "admin"
                  ? "Menyimpan perubahan..."
                  : "Menyimpan draf..."}
              </span>
            </>
          ) : autosaveState.kind === "saved" ? (
            <>
              <Check
                className="h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span>
                Tersimpan otomatis
                {autosaveState.savedAtLabel
                  ? ` pukul ${autosaveState.savedAtLabel}`
                  : ""}
              </span>
            </>
          ) : autosaveState.kind === "dirty" ? (
            <>
              <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Menunggu jeda ketik untuk menyimpan...</span>
            </>
          ) : autosaveState.kind === "invalid" ? (
            <>
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span className="text-[var(--text)]">
                {autosaveState.message}
              </span>
            </>
          ) : autosaveState.kind === "error" ? (
            <>
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span className="text-[var(--text)]">
                Gagal simpan otomatis: {autosaveState.message}
              </span>
            </>
          ) : (
            <>
              <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Kode Order: <strong className="text-[var(--text)]">{orderCode}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handleManualSave();
              }}
              disabled={autosaveState.kind === "saving" || isSubmitting || isPhotoUploading}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isAwaitingPayment || mode === "admin"
                  ? "Simpan Perubahan"
                  : "Simpan Draf"}
              </span>
            </button>

            {previewHref ? (
              <a
                href={previewHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (
                    currentSnapshotString !== lastSyncedSnapshotRef.current &&
                    !isPhotoUploading &&
                    !isSubmitting
                  ) {
                    if (debounceTimerRef.current !== null) {
                      window.clearTimeout(debounceTimerRef.current);
                      debounceTimerRef.current = null;
                    }
                    void persistSaveOrder({
                      trigger: "autosave",
                      includePasswordMutation: false,
                    });
                  }
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <span>Lihat Preview</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          {previewHref && autosaveState.kind === "dirty" ? (
            <p className="text-xs text-[var(--muted)]">
              Simpan dulu agar perubahan terakhir tampil di Preview
            </p>
          ) : null}
        </div>
      </div>

      {restoredLocalCache ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)]">
          <span>
            Isian lokal terakhir yang belum sempat tersinkron telah dipulihkan.
          </span>
          <button
            type="button"
            onClick={() => setRestoredLocalCache(false)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs font-medium text-[var(--primary)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {isPhotoUploading ? (
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)]"
        >
          <LoaderCircle
            className="h-4 w-4 shrink-0 text-[var(--primary)] motion-safe:animate-spin"
            aria-hidden="true"
          />
          <span>
            Foto sedang diproses di latar belakang. Anda tetap dapat mengisi langkah lain, namun pengiriman menunggu unggahan selesai.
          </span>
        </div>
      ) : null}

      {/* Indikator progres & navigasi cepat langkah */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-[var(--text)]">
            Langkah {safeStepIndex + 1} dari {visibleSteps.length}:{" "}
            {currentStep.title}
          </p>
          <div
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={visibleSteps.length}
            aria-valuenow={safeStepIndex + 1}
            aria-label={`Langkah ${safeStepIndex + 1} dari ${visibleSteps.length}: ${currentStep.title}`}
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--border)]"
          >
            <div
              className="h-full rounded-full bg-[var(--primary)] transition-all duration-300 motion-reduce:transition-none"
              style={{
                width: `${((safeStepIndex + 1) / visibleSteps.length) * 100}%`,
              }}
            />
          </div>
        </div>

        <nav
          aria-label="Navigasi langkah formulir"
          className="flex flex-nowrap gap-1.5 overflow-x-auto px-0.5 py-1 sm:flex-wrap sm:overflow-visible"
        >
          {visibleSteps.map((step, idx) => {
            const isCurrent = idx === safeStepIndex;
            const isCompleted = idx < safeStepIndex;
            const shortLabel = STEP_SHORT_LABELS[step.id] ?? step.title;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => handleGoToStep(idx)}
                aria-current={isCurrent ? "step" : undefined}
                className={[
                  "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:text-sm",
                  isCurrent
                    ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : isCompleted
                      ? "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]"
                      : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)] hover:text-[var(--text)]",
                ].join(" ")}
              >
                {isCompleted ? (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                ) : null}
                <span>{idx + 1}.</span>
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Formulir langkah aktif */}
      <form
        onSubmit={(event) => {
          void handleFinalSubmit(event);
        }}
        noValidate
        className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
      >
        {/* Field honeypot anti-spam tersembunyi */}
        <div aria-hidden="true" className="sr-only">
          <label htmlFor={`${formId}-website`}>Situs web</label>
          <input
            id={`${formId}-website`}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </div>

        <header className="space-y-1 border-b border-[var(--border)] pb-4">
          <h2 className="font-serif text-xl font-semibold leading-snug text-[var(--text)] sm:text-2xl">
            {currentStep.title}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            {currentStep.description}
          </p>
        </header>

        {validationIssues.length > 0 ? (
          <div
            ref={errorAlertRef}
            role="alert"
            tabIndex={-1}
            className="space-y-2.5 rounded-xl border border-[var(--primary)] bg-[var(--bg)] p-4 text-sm text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-semibold text-[var(--text)]">
                  Periksa kembali isian berikut:
                </p>
                <ul className="list-disc space-y-1 pl-4 text-sm">
                  {validationIssues.slice(0, 6).map((issue, idx) => (
                    <li key={`${issue.stepId}-${idx}`}>{issue.message}</li>
                  ))}
                </ul>
                {validationIssues.length > 6 ? (
                  <p className="pt-0.5 text-xs font-medium text-[var(--muted)]">
                    Dan {validationIssues.length - 6} isian lainnya yang perlu diperiksa.
                  </p>
                ) : null}
              </div>
            </div>

            {firstErrorStepTarget ? (
              <button
                type="button"
                onClick={() => handleGoToStep(firstErrorStepTarget.index)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--primary)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Buka Langkah {firstErrorStepTarget.index + 1}:{" "}
                {firstErrorStepTarget.step.title}
              </button>
            ) : null}
          </div>
        ) : null}

        {actionNotice ? (
          <div
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)]"
          >
            <Check
              className="h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span>{actionNotice}</span>
          </div>
        ) : null}

        <div className="space-y-6">
          {currentStep.fields.map((field) => renderField(field))}

          {/* Pertahankan PhotoUploader tetap terpasang agar antrean unggah tidak terputus saat berpindah langkah */}
          <div className={isPhotoStepActive ? "block" : "hidden"}>
            <PhotoUploader
              photos={content.photos}
              photoUrls={photoUrls}
              polaroidPhotoIndex={content.scenes.finale.polaroidPhotoIndex}
              maxPhotos={maxPhotos}
              orderCode={orderCode}
              manageToken={manageToken}
              adminSig={adminSig}
              onPhotosChange={handlePhotosChange}
              onPolaroidIndexChange={handlePolaroidIndexChange}
              onBusyChange={setIsPhotoUploading}
            />
          </div>
        </div>

        {isLastStep && mode === "buyer" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 text-sm">
            <div>
              <p className="font-medium text-[var(--text)]">
                Paket {template.name}
              </p>
              <p className="text-xs text-[var(--muted)]">
                Sekali bayar untuk masa aktif 1 tahun
              </p>
            </div>
            <p className="text-base font-semibold text-[var(--text)]">
              {formatRupiah(priceIdr)}
            </p>
          </div>
        ) : null}

        {/* Navigasi bawah langkah */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          {!isFirstStep ? (
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={isSubmitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {!isLastStep ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto sm:min-w-[180px]"
            >
              <span>Lanjut</span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting || isPhotoUploading}
              aria-busy={isSubmitting}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[220px]"
            >
              {isSubmitting ? (
                <LoaderCircle
                  className="h-4 w-4 shrink-0 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : isAwaitingPayment || mode === "admin" ? (
                <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? isAwaitingPayment || mode === "admin"
                    ? "Menyimpan..."
                    : "Mengirim Order..."
                  : isAwaitingPayment || mode === "admin"
                    ? "Simpan Perubahan"
                    : "Kirim & Lanjut ke Pembayaran"}
              </span>
            </button>
          )}
        </div>
      </form>

      <TermsSummaryModal
        isOpen={isTermsModalOpen}
        onClose={() => setIsTermsModalOpen(false)}
        termsVersion={termsVersion}
      />
    </div>
  );
}
