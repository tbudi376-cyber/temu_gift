import {
  generateOrderCode,
  generatePublicId,
  generateRandomToken,
  isValidOrderCode,
  type RandomBytesFn,
} from "./codes";
import { type ApiResponse, errorResponse, okResponse } from "./envelope";
import {
  type AnyGiftContent,
  type GiftThemeConfig,
  validateGiftContent,
  validateThemeConfig,
} from "./gift-validation";
import {
  type AssetFullRecord,
  type AuditEntry,
  buildPhotoThumbnailUrl,
  buildPhotoUrlMap,
  DEFAULT_THEME,
  type GiftRecord,
  type GiftRepository,
  inspectPasswordProtection,
  isPlainObject,
  type MusicTrackRecord,
  type OrderFullRecord,
  parsePositiveIntSetting,
  parseThemeSafely,
  readValidatedHmacSecret,
  resolveActiveMusicTrack,
} from "./handlers";
import {
  getMaxPhotosForTemplate,
  MAX_PAYMENT_PROOF_BYTES,
  MAX_PHOTO_BYTES,
  validateUploadedImage,
} from "./media";
import {
  createDefaultDraftContent,
  isOrderableTemplateId,
  type OrderableTemplateId,
  validateBuyerName,
  validateBuyerWhatsapp,
  validateDraftContent,
  validateOrderPasswordInput,
} from "./order-validation";
import {
  type CacheStore,
  CHECK_SLUG_RATE_LIMIT,
  checkAndConsumeRateLimit,
  CREATE_ORDER_RATE_LIMIT,
  isRateLimited,
  ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT,
  ORDER_AUTH_FAIL_RATE_LIMIT,
  SAVE_ORDER_RATE_LIMIT,
  TRACK_GLOBAL_RATE_LIMIT,
  TRACK_PER_CODE_RATE_LIMIT,
  UPLOAD_PAYMENT_PROOF_RATE_LIMIT,
  UPLOAD_PHOTO_RATE_LIMIT,
} from "./ratelimit";
import { validateCustomSlug } from "./slug";
import {
  canTransition,
  isDraftExpired,
  isEditableOrderStatus,
  isOrderStatus,
  type OrderStatus,
} from "./status";
import {
  assertValidAdminSecret,
  buildAdminPreviewLink,
  createAdminSignature,
  hashGiftPassword,
  hashManageToken,
  verifyAdminSignature,
  verifyManageToken,
} from "./tokens";

export interface SaveOrderPhotoInput {
  orderCode: string;
  existingFolderId?: string;
  filename: string;
  mime: string;
  bytes: Uint8Array;
}

export interface SaveOrderPhotoResult {
  driveFileId: string;
  folderId: string;
}

export interface SavePaymentProofInput {
  orderCode: string;
  filename: string;
  mime: string;
  bytes: Uint8Array;
}

export interface SavePaymentProofResult {
  driveFileId: string;
}

export interface OrderDriveStore {
  saveOrderPhoto(input: SaveOrderPhotoInput): SaveOrderPhotoResult;
  savePaymentProof(input: SavePaymentProofInput): SavePaymentProofResult;
  removeFilePermanently(driveFileId: string): void;
}

export type TurnstileVerifyResult =
  | { ok: true }
  | { ok: false; error?: string };

export interface TurnstileVerifier {
  verify(token: string): TurnstileVerifyResult;
}

export interface OrderRepository extends GiftRepository {
  findOrderByCode(orderCode: string): OrderFullRecord | null;
  findPhotoAssetsByOrderCode(orderCode: string): AssetFullRecord[];
  createOrderWithGift(input: { order: OrderFullRecord; gift: GiftRecord }): void;
  findGiftByOrderCode(orderCode: string): GiftRecord | null;
  findGiftByCustomSlug(slug: string): GiftRecord | null;
  updateOrderAndGift(input: {
    orderCode: string;
    orderPatch?: Partial<OrderFullRecord>;
    giftPatch?: Partial<GiftRecord>;
    guard?: {
      allowedStatuses?: readonly string[];
      uniqueCustomSlug?: string;
    };
  }): void;
  addAssetRecord(
    asset: AssetFullRecord,
    guard?: {
      allowedOrderStatuses?: readonly string[];
      maxPhotos?: number;
    },
  ): void;
  findAssetById(assetId: string): AssetFullRecord | null;
  deleteAssetRecord(assetId: string): boolean;
  setOrderDriveFolderId(
    orderCode: string,
    driveFolderId: string,
    updatedAt: string,
  ): void;
  recordPaymentProofAndSubmitReview(input: {
    orderCode: string;
    asset: AssetFullRecord;
    paymentProofFileId: string;
    paidAt: string;
    updatedAt: string;
    adminPreviewLink?: string;
  }): void;
  appendAuditEntry?(entry: AuditEntry): void;
}

export interface OrderHandlerDeps {
  repo: OrderRepository;
  drive: OrderDriveStore;
  cache: CacheStore;
  getHmacSecret: () => string;
  getAdminSecret?: () => string;
  siteBaseUrl?: string;
  randomBytes: RandomBytesFn;
  turnstile?: TurnstileVerifier;
  nowMs?: () => number;
}

export interface CreateOrderData {
  orderCode: string;
  manageToken: string;
  templateId: OrderableTemplateId;
  status: "draft";
  draftExpiresAt: string;
  priceIdr: number;
}

export interface PublicAssetInfo {
  assetId: string;
  kind: string;
  mime: string;
  sizeBytes: number;
  createdAt: string;
}

export interface GetOrderData {
  orderCode: string;
  templateId: string;
  status: OrderStatus | string;
  canEdit: boolean;
  accessMode: "buyer" | "admin";
  buyerName: string;
  buyerWhatsapp: string;
  priceIdr: number;
  hasPaymentProof: boolean;
  paidAt: string;
  reviewedAt: string;
  rejectReason: string;
  acceptedTermsAt: string;
  draftExpiresAt: string;
  createdAt: string;
  updatedAt: string;
  publicId: string;
  customSlug: string;
  hasPassword: boolean;
  passwordHint: string;
  theme: GiftThemeConfig;
  content: Record<string, unknown>;
  photos: PublicAssetInfo[];
  photoUrls: Record<string, string>;
  expiresAt: string;
  isSuspended: boolean;
}

export interface SaveOrderData {
  orderCode: string;
  status: string;
  updatedAt: string;
  customSlug: string;
  hasPassword: boolean;
  passwordHint: string;
  buyerName: string;
  buyerWhatsapp: string;
}

export interface SubmitOrderData {
  orderCode: string;
  status: "awaiting_payment";
  acceptedTermsAt: string;
  draftExpiresAt: string;
  priceIdr: number;
  updatedAt: string;
}

export interface UploadPhotoData {
  asset: PublicAssetInfo;
  photoUrl: string;
}

export interface DeletePhotoData {
  deleted: true;
  assetId: string;
}

export interface UploadPaymentProofData {
  orderCode: string;
  status: "in_review";
  paidAt: string;
}

export interface TrackOrderData {
  orderCode: string;
  templateId: string;
  status: string;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
  paidAt: string;
  reviewedAt: string;
  draftExpiresAt: string;
  expiresAt: string;
}

export interface PreviewOrderData {
  orderCode: string;
  templateId: string;
  status: string;
  accessMode: "buyer" | "admin";
  theme: GiftThemeConfig;
  content: Record<string, unknown>;
  photoUrls: Record<string, string>;
  musicTrack: MusicTrackRecord | null;
  draftExpiresAt: string;
}

export interface CheckSlugData {
  available: boolean;
  slug: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ORDER_CODE_ATTEMPTS = 10;
const DEFAULT_PRICE_IDR = 35_000;
const DEFAULT_DRAFT_DAYS = 7;
const MAX_MANAGE_TOKEN_LENGTH = 256;
const ADMIN_STRICT_EDIT_STATUSES = new Set<string>([
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
]);
const ADMIN_EDITABLE_ORDER_STATUSES = [
  "draft",
  "awaiting_payment",
  "rejected",
  "in_review",
  "active",
  "expired",
] as const;

function extractTokenInput(body: Record<string, unknown>): string {
  const raw = body.token !== undefined ? body.token : body.manageToken;
  if (typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim();
  return trimmed.length > MAX_MANAGE_TOKEN_LENGTH ? "" : trimmed;
}

function extractAdminSigInput(body: Record<string, unknown>): string {
  if (typeof body.adminSig !== "string") {
    return "";
  }
  return body.adminSig.trim();
}

function readValidatedAdminSecret(deps: OrderHandlerDeps): string | null {
  if (typeof deps.getAdminSecret !== "function") {
    return null;
  }
  try {
    const secret = deps.getAdminSecret();
    assertValidAdminSecret(secret);
    return secret;
  } catch {
    return null;
  }
}

function tryBuildAdminPreviewLink(
  deps: OrderHandlerDeps,
  orderCode: string,
): string {
  const adminSecret = readValidatedAdminSecret(deps);
  if (adminSecret === null) {
    return "";
  }
  const sig = createAdminSignature(adminSecret, orderCode);
  return buildAdminPreviewLink(deps.siteBaseUrl ?? "", orderCode, sig);
}

function normalizeOrderCodeInput(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toUpperCase() : "";
}

function toPublicAssetInfo(asset: AssetFullRecord): PublicAssetInfo {
  return {
    assetId: asset.assetId,
    kind: asset.kind,
    mime: asset.mime,
    sizeBytes: asset.sizeBytes,
    createdAt: asset.createdAt,
  };
}

const SCENE_OBJECT_KEYS: Record<OrderableTemplateId, readonly string[]> = {
  "birthday-story": ["intro", "quiz", "letter", "finale"],
  anniversary: [
    "loading",
    "hook",
    "hero",
    "timeline",
    "gallery",
    "letter",
    "interactive",
    "closing",
  ],
  "greeting-lite": ["cover", "message", "photos", "closing"],
};

function parseStoredContent(
  rawContentJson: string,
  templateId: string,
): Record<string, unknown> | null {
  if (typeof rawContentJson !== "string" || rawContentJson.trim().length === 0) {
    const fallbackId: OrderableTemplateId = isOrderableTemplateId(templateId)
      ? templateId
      : "birthday-story";
    return createDefaultDraftContent(fallbackId) as unknown as Record<
      string,
      unknown
    >;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContentJson);
  } catch {
    return null;
  }
  return isPlainObject(parsed) ? parsed : null;
}

function mergeTemplateContent(
  templateId: string,
  existing: Record<string, unknown>,
  incoming: unknown,
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  if (incoming === undefined) {
    return { ok: true, value: existing };
  }
  if (!isPlainObject(incoming)) {
    return { ok: false, error: "Konten gift harus berupa objek JSON." };
  }

  const merged: Record<string, unknown> = { ...existing, ...incoming };

  if (isPlainObject(existing.recipient) && isPlainObject(incoming.recipient)) {
    merged.recipient = { ...existing.recipient, ...incoming.recipient };
  }
  if (isPlainObject(existing.sender) && isPlainObject(incoming.sender)) {
    merged.sender = { ...existing.sender, ...incoming.sender };
  }
  if (isPlainObject(existing.scenes) && isPlainObject(incoming.scenes)) {
    const mergedScenes: Record<string, unknown> = {
      ...existing.scenes,
      ...incoming.scenes,
    };
    const sceneKeys = isOrderableTemplateId(templateId)
      ? SCENE_OBJECT_KEYS[templateId]
      : [];
    for (const key of sceneKeys) {
      if (
        isPlainObject(existing.scenes[key]) &&
        isPlainObject(incoming.scenes[key])
      ) {
        mergedScenes[key] = {
          ...(existing.scenes[key] as Record<string, unknown>),
          ...(incoming.scenes[key] as Record<string, unknown>),
        };
      }
    }
    merged.scenes = mergedScenes;
  }

  return { ok: true, value: merged };
}

type AuthorizedOrderResult =
  | {
      ok: true;
      actor: "buyer" | "admin";
      order: OrderFullRecord;
      secret: string;
      nowMs: number;
    }
  | { ok: false; response: ApiResponse<never> };

function recordOrderAuthFailure(
  cache: CacheStore,
  orderCode: string,
  nowMs: number,
): void {
  checkAndConsumeRateLimit(
    cache,
    {
      key: `order_auth_fail:${orderCode}`,
      ...ORDER_AUTH_FAIL_RATE_LIMIT,
      atomic: true,
    },
    nowMs,
  );
  checkAndConsumeRateLimit(
    cache,
    {
      key: "order_auth_fail:global",
      ...ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT,
      atomic: true,
    },
    nowMs,
  );
}

function authorizeOrderAccess(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
  opts?: { allowAdmin?: boolean },
): AuthorizedOrderResult {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const orderCode = normalizeOrderCodeInput(body.orderCode);
  if (!isValidOrderCode(orderCode)) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", "Kode order tidak valid."),
    };
  }

  const perOrderRl = isRateLimited(
    deps.cache,
    { key: `order_auth_fail:${orderCode}`, ...ORDER_AUTH_FAIL_RATE_LIMIT },
    nowMs,
  );
  if (!perOrderRl.allowed) {
    return {
      ok: false,
      response: errorResponse(
        "RATE_LIMITED",
        `Terlalu banyak percobaan otorisasi gagal untuk order ini. Coba lagi dalam ${perOrderRl.retryAfterSec} detik.`,
      ),
    };
  }

  const globalRl = isRateLimited(
    deps.cache,
    { key: "order_auth_fail:global", ...ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT },
    nowMs,
  );
  if (!globalRl.allowed) {
    return {
      ok: false,
      response: errorResponse(
        "RATE_LIMITED",
        `Terlalu banyak percobaan otorisasi gagal. Coba lagi dalam ${globalRl.retryAfterSec} detik.`,
      ),
    };
  }

  const secret = readValidatedHmacSecret(deps);
  if (secret === null) {
    return {
      ok: false,
      response: errorResponse(
        "INTERNAL",
        "Konfigurasi keamanan server belum tersedia.",
      ),
    };
  }

  const adminSig = extractAdminSigInput(body);
  if (adminSig.length > 0) {
    if (!opts?.allowAdmin) {
      return {
        ok: false,
        response: errorResponse(
          "FORBIDDEN",
          "Aksi ini hanya tersedia untuk pembeli dengan token kelola.",
        ),
      };
    }

    const adminSecret = readValidatedAdminSecret(deps);
    if (adminSecret === null) {
      return {
        ok: false,
        response: errorResponse(
          "INTERNAL",
          "Konfigurasi keamanan admin server belum tersedia.",
        ),
      };
    }

    if (!verifyAdminSignature(adminSecret, orderCode, adminSig)) {
      recordOrderAuthFailure(deps.cache, orderCode, nowMs);
      return {
        ok: false,
        response: errorResponse(
          "FORBIDDEN",
          "Tanda tangan admin tidak sesuai atau tidak valid.",
        ),
      };
    }

    const adminOrder = deps.repo.findOrderByCode(orderCode);
    if (!adminOrder || adminOrder.status === "deleted") {
      return {
        ok: false,
        response: errorResponse("NOT_FOUND", "Order tidak ditemukan."),
      };
    }

    return { ok: true, actor: "admin", order: adminOrder, secret, nowMs };
  }

  const token = extractTokenInput(body);
  if (token.length === 0) {
    recordOrderAuthFailure(deps.cache, orderCode, nowMs);
    return {
      ok: false,
      response: errorResponse(
        "FORBIDDEN",
        "Token kelola tidak valid atau tidak disertakan.",
      ),
    };
  }

  const order = deps.repo.findOrderByCode(orderCode);
  if (!order) {
    recordOrderAuthFailure(deps.cache, orderCode, nowMs);
    return {
      ok: false,
      response: errorResponse("NOT_FOUND", "Order tidak ditemukan."),
    };
  }

  if (order.status === "deleted") {
    if (
      order.manageTokenHash.trim().length > 0 &&
      !verifyManageToken(secret, token, order.manageTokenHash)
    ) {
      recordOrderAuthFailure(deps.cache, orderCode, nowMs);
      return {
        ok: false,
        response: errorResponse("FORBIDDEN", "Token kelola tidak sesuai."),
      };
    }
    return {
      ok: false,
      response: errorResponse("NOT_FOUND", "Order tidak ditemukan."),
    };
  }

  if (
    order.manageTokenHash.trim().length === 0 ||
    !verifyManageToken(secret, token, order.manageTokenHash)
  ) {
    recordOrderAuthFailure(deps.cache, orderCode, nowMs);
    return {
      ok: false,
      response: errorResponse("FORBIDDEN", "Token kelola tidak sesuai."),
    };
  }

  if (isDraftExpired(order.status, order.draftExpiresAt, nowMs)) {
    return {
      ok: false,
      response: errorResponse(
        "EXPIRED",
        "Masa berlaku draf order ini telah berakhir.",
      ),
    };
  }

  return { ok: true, actor: "buyer", order, secret, nowMs };
}

function isSlugTakenByAnotherOrder(
  repo: OrderRepository,
  slug: string,
  ownOrderCode: string,
): boolean {
  const existingGift = repo.findGiftByCustomSlug(slug);
  if (!existingGift) {
    return false;
  }
  if (existingGift.orderCode === ownOrderCode) {
    return false;
  }
  const ownerOrder = repo.findOrderByCode(existingGift.orderCode);
  if (ownerOrder && ownerOrder.status === "deleted") {
    return false;
  }
  return true;
}

function validateActiveLibraryMusicTrack(
  content: AnyGiftContent,
  repo: OrderRepository,
  requireTrackIdWhenLibrary: boolean,
): string | null {
  if (content.music.mode !== "library") {
    return null;
  }
  const trackId = (content.music.trackId ?? "").trim();
  if (trackId.length === 0) {
    return requireTrackIdWhenLibrary
      ? "ID lagu library (music.trackId) tidak boleh kosong."
      : null;
  }
  const activeTracks = repo.listActiveMusicTracks();
  const exists = activeTracks.some((t) => t.isActive && t.trackId === trackId);
  if (!exists) {
    return `Lagu dengan ID "${trackId}" tidak tersedia atau sudah tidak aktif.`;
  }
  return null;
}

type PasswordResolution =
  | {
      ok: true;
      passwordHash: string;
      passwordSalt: string;
      passwordHint: string;
    }
  | { ok: false; response: ApiResponse<never> };

function resolvePasswordUpdate(
  body: Record<string, unknown>,
  gift: GiftRecord,
  secret: string,
  randomBytes: RandomBytesFn,
): PasswordResolution {
  if (body.clearPassword === true) {
    if (typeof body.password === "string" && body.password.length > 0) {
      return {
        ok: false,
        response: errorResponse(
          "INVALID_INPUT",
          "Tidak dapat mengatur kata sandi baru sekaligus menghapus kata sandi.",
        ),
      };
    }
    return {
      ok: true,
      passwordHash: "",
      passwordSalt: "",
      passwordHint: "",
    };
  }

  const hasNewPassword =
    body.password !== undefined &&
    body.password !== null &&
    body.password !== "";

  if (hasNewPassword) {
    const hintInput =
      body.passwordHint !== undefined ? body.passwordHint : gift.passwordHint;
    const pwRes = validateOrderPasswordInput(body.password, hintInput);
    if (!pwRes.ok) {
      return {
        ok: false,
        response: errorResponse("INVALID_INPUT", pwRes.error),
      };
    }
    const salt = generateRandomToken(randomBytes, 16);
    const hash = hashGiftPassword(secret, salt, pwRes.value.password);
    return {
      ok: true,
      passwordHash: hash,
      passwordSalt: salt,
      passwordHint: pwRes.value.hint,
    };
  }

  const passwordState = inspectPasswordProtection(gift);
  if (passwordState.kind === "corrupt") {
    return { ok: false, response: passwordState.response };
  }

  let nextHint = gift.passwordHint;
  if (body.passwordHint !== undefined) {
    const hintRes = validateOrderPasswordInput(undefined, body.passwordHint);
    if (!hintRes.ok) {
      return {
        ok: false,
        response: errorResponse("INVALID_INPUT", hintRes.error),
      };
    }
    nextHint = hintRes.value.hint;
  }

  return {
    ok: true,
    passwordHash: gift.passwordHash,
    passwordSalt: gift.passwordSalt,
    passwordHint: nextHint,
  };
}

type SlugResolution =
  | { ok: true; customSlug: string }
  | { ok: false; response: ApiResponse<never> };

function resolveCustomSlugUpdate(
  rawCustomSlug: unknown,
  existingSlug: string,
  orderCode: string,
  repo: OrderRepository,
  validateExistingIfOmitted: boolean,
): SlugResolution {
  if (rawCustomSlug === undefined) {
    const kept = existingSlug.trim().toLowerCase();
    if (kept.length === 0) {
      return { ok: true, customSlug: "" };
    }
    if (!validateExistingIfOmitted) {
      return { ok: true, customSlug: kept };
    }
    const checkKept = validateCustomSlug(kept);
    if (!checkKept.ok) {
      return {
        ok: false,
        response: errorResponse("INVALID_INPUT", checkKept.error),
      };
    }
    if (isSlugTakenByAnotherOrder(repo, checkKept.slug, orderCode)) {
      return {
        ok: false,
        response: errorResponse(
          "INVALID_INPUT",
          "Slug kustom sudah digunakan. Silakan pilih slug lain.",
        ),
      };
    }
    return { ok: true, customSlug: checkKept.slug };
  }

  if (typeof rawCustomSlug !== "string") {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", "Slug kustom harus berupa teks."),
    };
  }

  const trimmed = rawCustomSlug.trim().toLowerCase();
  if (trimmed.length === 0) {
    return { ok: true, customSlug: "" };
  }

  const validated = validateCustomSlug(trimmed);
  if (!validated.ok) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", validated.error),
    };
  }

  if (isSlugTakenByAnotherOrder(repo, validated.slug, orderCode)) {
    return {
      ok: false,
      response: errorResponse(
        "INVALID_INPUT",
        "Slug kustom sudah digunakan. Silakan pilih slug lain.",
      ),
    };
  }

  return { ok: true, customSlug: validated.slug };
}

type OrderDraftOrSubmitValidation =
  | {
      ok: true;
      buyerName: string;
      buyerWhatsapp: string;
      theme: GiftThemeConfig;
      content: AnyGiftContent;
      customSlug: string;
      passwordHash: string;
      passwordSalt: string;
      passwordHint: string;
    }
  | { ok: false; response: ApiResponse<never> };

function validateAndMergeOrderPayload(input: {
  body: Record<string, unknown>;
  order: OrderFullRecord;
  gift: GiftRecord;
  deps: OrderHandlerDeps;
  secret: string;
  strict: boolean;
  requireBuyerContact?: boolean;
}): OrderDraftOrSubmitValidation {
  const { body, order, gift, deps, secret, strict } = input;
  const requireBuyerContact = input.requireBuyerContact ?? strict;

  const buyerNameRaw =
    body.buyerName !== undefined ? body.buyerName : order.buyerName;
  const buyerNameRes = validateBuyerName(buyerNameRaw, requireBuyerContact);
  if (!buyerNameRes.ok) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", buyerNameRes.error),
    };
  }

  const buyerWaRaw =
    body.buyerWhatsapp !== undefined ? body.buyerWhatsapp : order.buyerWhatsapp;
  const buyerWaRes = validateBuyerWhatsapp(buyerWaRaw, requireBuyerContact);
  if (!buyerWaRes.ok) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", buyerWaRes.error),
    };
  }

  let theme: GiftThemeConfig;
  if (body.theme !== undefined) {
    const themeRes = validateThemeConfig(body.theme);
    if (!themeRes.ok) {
      return {
        ok: false,
        response: errorResponse("INVALID_INPUT", themeRes.errors[0]),
      };
    }
    theme = themeRes.value;
  } else {
    theme = parseThemeSafely(gift.themeJson);
  }

  const storedContent = parseStoredContent(gift.contentJson, order.templateId);
  if (storedContent === null) {
    return {
      ok: false,
      response: errorResponse("INTERNAL", "Data konten gift tidak valid."),
    };
  }

  const mergedContentRes = mergeTemplateContent(
    order.templateId,
    storedContent,
    body.content,
  );
  if (!mergedContentRes.ok) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", mergedContentRes.error),
    };
  }

  const photoAssets = deps.repo.findPhotoAssetsByOrderCode(order.orderCode);
  const allowedAssetIds = new Set(
    photoAssets
      .filter((a) => a.orderCode === order.orderCode && a.kind === "photo")
      .map((a) => a.assetId),
  );

  const contentRes = strict
    ? validateGiftContent(order.templateId, mergedContentRes.value, {
        allowedAssetIds,
      })
    : validateDraftContent(order.templateId, mergedContentRes.value, {
        allowedAssetIds,
      });

  if (!contentRes.ok) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", contentRes.errors[0]),
    };
  }

  const trackError = validateActiveLibraryMusicTrack(
    contentRes.value,
    deps.repo,
    strict,
  );
  if (trackError !== null) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", trackError),
    };
  }

  const slugRes = resolveCustomSlugUpdate(
    body.customSlug,
    gift.customSlug,
    order.orderCode,
    deps.repo,
    strict,
  );
  if (!slugRes.ok) {
    return { ok: false, response: slugRes.response };
  }

  const pwRes = resolvePasswordUpdate(body, gift, secret, deps.randomBytes);
  if (!pwRes.ok) {
    return { ok: false, response: pwRes.response };
  }

  return {
    ok: true,
    buyerName: buyerNameRes.value,
    buyerWhatsapp: buyerWaRes.value,
    theme,
    content: contentRes.value,
    customSlug: slugRes.customSlug,
    passwordHash: pwRes.passwordHash,
    passwordSalt: pwRes.passwordSalt,
    passwordHint: pwRes.passwordHint,
  };
}

/**
 * 1. Membuat draf order baru dan mengembalikan Kode Order + manageToken sekali tampil.
 */
export function handleCreateOrder(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<CreateOrderData> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();

  for (const rawTrap of [body.honeypot, body.website]) {
    if (typeof rawTrap === "string" && rawTrap.trim().length > 0) {
      return errorResponse("INVALID_INPUT", "Permintaan tidak valid.");
    }
    if (
      rawTrap !== undefined &&
      rawTrap !== null &&
      typeof rawTrap !== "string"
    ) {
      return errorResponse("INVALID_INPUT", "Permintaan tidak valid.");
    }
  }

  const templateId =
    typeof body.templateId === "string" ? body.templateId.trim() : "";
  if (!isOrderableTemplateId(templateId)) {
    return errorResponse(
      "INVALID_INPUT",
      "Template yang dipilih belum tersedia untuk pemesanan.",
    );
  }

  if (deps.turnstile) {
    const turnstileToken =
      typeof body.turnstileToken === "string" ? body.turnstileToken.trim() : "";
    let verified: TurnstileVerifyResult;
    try {
      verified = deps.turnstile.verify(turnstileToken);
    } catch {
      return errorResponse(
        "INTERNAL",
        "Gagal memverifikasi keamanan. Silakan coba lagi.",
      );
    }
    if (!verified.ok) {
      return errorResponse(
        "FORBIDDEN",
        verified.error?.trim() ||
          "Verifikasi keamanan gagal. Silakan muat ulang dan coba lagi.",
      );
    }
  }

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    { key: "create_order:global", ...CREATE_ORDER_RATE_LIMIT, atomic: true },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak pembuatan order saat ini. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  const secret = readValidatedHmacSecret(deps);
  if (secret === null) {
    return errorResponse(
      "INTERNAL",
      "Konfigurasi keamanan server belum tersedia.",
    );
  }

  let orderCode = "";
  for (let attempt = 0; attempt < MAX_ORDER_CODE_ATTEMPTS; attempt += 1) {
    const candidate = generateOrderCode(deps.randomBytes);
    if (!deps.repo.findOrderByCode(candidate)) {
      orderCode = candidate;
      break;
    }
  }
  if (!orderCode) {
    return errorResponse(
      "INTERNAL",
      "Gagal membuat kode order unik. Silakan coba lagi.",
    );
  }

  const manageToken = generateRandomToken(deps.randomBytes, 32);
  const manageTokenHash = hashManageToken(secret, manageToken);

  const settings = deps.repo.readSettingsMap();
  const priceIdr = parsePositiveIntSetting(settings.price_idr, DEFAULT_PRICE_IDR);
  const draftDays = parsePositiveIntSetting(
    settings.draft_days,
    DEFAULT_DRAFT_DAYS,
  );

  const nowIso = new Date(nowMs).toISOString();
  const draftExpiresAt = new Date(nowMs + draftDays * DAY_MS).toISOString();

  const order: OrderFullRecord = {
    orderCode,
    templateId,
    status: "draft",
    publicId: "",
    manageTokenHash,
    buyerName: "",
    buyerWhatsapp: "",
    priceIdr,
    paymentProofFileId: "",
    paidAt: "",
    reviewedAt: "",
    rejectReason: "",
    acceptedTermsAt: "",
    draftExpiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
    driveFolderId: "",
    adminPreviewLink: tryBuildAdminPreviewLink(deps, orderCode),
  };

  const gift: GiftRecord = {
    publicId: "",
    orderCode,
    customSlug: "",
    contentJson: JSON.stringify(createDefaultDraftContent(templateId)),
    themeJson: JSON.stringify(DEFAULT_THEME),
    passwordHash: "",
    passwordSalt: "",
    passwordHint: "",
    activatedAt: "",
    expiresAt: "",
    isSuspended: false,
    viewCount: 0,
    firstViewedAt: "",
    lastViewedAt: "",
  };

  deps.repo.createOrderWithGift({ order, gift });

  return okResponse<CreateOrderData>({
    orderCode,
    manageToken,
    templateId,
    status: "draft",
    draftExpiresAt,
    priceIdr,
  });
}

/**
 * 2. Mengambil detail order & gift untuk halaman /kelola tanpa membocorkan field rahasia.
 */
export function handleGetOrder(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<GetOrderData> {
  const auth = authorizeOrderAccess(body, deps, { allowAdmin: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { order } = auth;
  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (!gift) {
    return errorResponse("NOT_FOUND", "Data gift untuk order ini tidak ditemukan.");
  }

  const passwordState = inspectPasswordProtection(gift);
  if (passwordState.kind === "corrupt") {
    return passwordState.response;
  }

  const content = parseStoredContent(gift.contentJson, order.templateId);
  if (content === null) {
    return errorResponse("INTERNAL", "Data konten gift tidak valid.");
  }

  const theme = parseThemeSafely(gift.themeJson);
  const photoAssets = deps.repo
    .findPhotoAssetsByOrderCode(order.orderCode)
    .filter((a) => a.orderCode === order.orderCode && a.kind === "photo");
  const photoUrls = buildPhotoUrlMap(order.orderCode, photoAssets);

  return okResponse<GetOrderData>({
    orderCode: order.orderCode,
    templateId: order.templateId,
    status: order.status,
    canEdit: auth.actor === "admin" || isEditableOrderStatus(order.status),
    accessMode: auth.actor,
    buyerName: order.buyerName,
    buyerWhatsapp: order.buyerWhatsapp,
    priceIdr: order.priceIdr,
    hasPaymentProof: order.paymentProofFileId.trim().length > 0,
    paidAt: order.paidAt,
    reviewedAt: order.reviewedAt,
    rejectReason: order.rejectReason,
    acceptedTermsAt: order.acceptedTermsAt,
    draftExpiresAt: order.draftExpiresAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    publicId: order.publicId,
    customSlug: gift.customSlug,
    hasPassword: passwordState.kind === "protected",
    passwordHint: gift.passwordHint,
    theme,
    content,
    photos: photoAssets.map(toPublicAssetInfo),
    photoUrls,
    expiresAt: gift.expiresAt,
    isSuspended: gift.isSuspended,
  });
}

/**
 * 3. Menyimpan perubahan order & konten draf (validasi penuh jika sudah awaiting_payment).
 */
export function handleSaveOrder(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<SaveOrderData> {
  const auth = authorizeOrderAccess(body, deps, { allowAdmin: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { order, secret, nowMs } = auth;
  if (auth.actor !== "admin" && !isEditableOrderStatus(order.status)) {
    return errorResponse(
      "FORBIDDEN",
      "Order dengan status saat ini tidak dapat diubah.",
    );
  }

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `save_order:${order.orderCode}`, ...SAVE_ORDER_RATE_LIMIT },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak permintaan simpan. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  if (body.acceptedTerms === false) {
    return errorResponse(
      "INVALID_INPUT",
      "Persetujuan syarat layanan tidak dapat dibatalkan.",
    );
  }

  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (!gift) {
    return errorResponse("NOT_FOUND", "Data gift untuk order ini tidak ditemukan.");
  }

  const strict =
    auth.actor === "admin"
      ? ADMIN_STRICT_EDIT_STATUSES.has(order.status)
      : order.status === "awaiting_payment";
  const requireBuyerContact = auth.actor === "admin" ? false : strict;
  const validated = validateAndMergeOrderPayload({
    body,
    order,
    gift,
    deps,
    secret,
    strict,
    requireBuyerContact,
  });
  if (!validated.ok) {
    return validated.response;
  }

  const nowIso = new Date(nowMs).toISOString();
  try {
    deps.repo.updateOrderAndGift({
      orderCode: order.orderCode,
      orderPatch: {
        buyerName: validated.buyerName,
        buyerWhatsapp: validated.buyerWhatsapp,
        updatedAt: nowIso,
      },
      giftPatch: {
        customSlug: validated.customSlug,
        contentJson: JSON.stringify(validated.content),
        themeJson: JSON.stringify(validated.theme),
        passwordHash: validated.passwordHash,
        passwordSalt: validated.passwordSalt,
        passwordHint: validated.passwordHint,
      },
      guard: {
        allowedStatuses: [order.status],
        uniqueCustomSlug: validated.customSlug || undefined,
      },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "CONFLICT_STATUS") {
        return errorResponse(
          "FORBIDDEN",
          "Order dengan status saat ini tidak dapat diubah.",
        );
      }
      if (err.message === "CONFLICT_SLUG") {
        return errorResponse(
          "INVALID_INPUT",
          "Slug kustom sudah digunakan. Silakan pilih slug lain.",
        );
      }
    }
    throw err;
  }

  if (auth.actor === "admin") {
    deps.repo.appendAuditEntry?.({
      timestamp: nowIso,
      adminEmail: "admin-link",
      action: "ADMIN_EDIT_ORDER",
      orderCode: order.orderCode,
      detail: `status=${order.status}`,
    });
  }

  return okResponse<SaveOrderData>({
    orderCode: order.orderCode,
    status: order.status,
    updatedAt: nowIso,
    customSlug: validated.customSlug,
    hasPassword: validated.passwordHash.length > 0,
    passwordHint: validated.passwordHint,
    buyerName: validated.buyerName,
    buyerWhatsapp: validated.buyerWhatsapp,
  });
}

/**
 * 4. Mengirim order ke tahap menunggu pembayaran setelah validasi penuh & persetujuan syarat.
 */
export function handleSubmitOrder(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<SubmitOrderData> {
  const auth = authorizeOrderAccess(body, deps);
  if (!auth.ok) {
    return auth.response;
  }

  const { order, secret, nowMs } = auth;
  if (!isOrderStatus(order.status) || !canTransition(order.status, "awaiting_payment")) {
    return errorResponse(
      "FORBIDDEN",
      "Order pada status saat ini tidak dapat dikirim ke tahap pembayaran.",
    );
  }

  if (body.acceptedTerms !== true) {
    return errorResponse(
      "INVALID_INPUT",
      "Anda wajib menyetujui Syarat Layanan dan Kebijakan Privasi sebelum mengirim order.",
    );
  }

  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (!gift) {
    return errorResponse("NOT_FOUND", "Data gift untuk order ini tidak ditemukan.");
  }

  const validated = validateAndMergeOrderPayload({
    body,
    order,
    gift,
    deps,
    secret,
    strict: true,
  });
  if (!validated.ok) {
    return validated.response;
  }

  const nowIso = new Date(nowMs).toISOString();
  let nextDraftExpiresAt = order.draftExpiresAt;
  if (
    order.status === "rejected" ||
    isDraftExpired("awaiting_payment", order.draftExpiresAt, nowMs)
  ) {
    const settings = deps.repo.readSettingsMap();
    const draftDays = parsePositiveIntSetting(
      settings.draft_days,
      DEFAULT_DRAFT_DAYS,
    );
    nextDraftExpiresAt = new Date(nowMs + draftDays * DAY_MS).toISOString();
  }

  const adminPreviewLink = tryBuildAdminPreviewLink(deps, order.orderCode);

  try {
    deps.repo.updateOrderAndGift({
      orderCode: order.orderCode,
      orderPatch: {
        status: "awaiting_payment",
        buyerName: validated.buyerName,
        buyerWhatsapp: validated.buyerWhatsapp,
        acceptedTermsAt: nowIso,
        draftExpiresAt: nextDraftExpiresAt,
        rejectReason: "",
        updatedAt: nowIso,
        ...(adminPreviewLink.length > 0 ? { adminPreviewLink } : {}),
      },
      giftPatch: {
        customSlug: validated.customSlug,
        contentJson: JSON.stringify(validated.content),
        themeJson: JSON.stringify(validated.theme),
        passwordHash: validated.passwordHash,
        passwordSalt: validated.passwordSalt,
        passwordHint: validated.passwordHint,
      },
      guard: {
        allowedStatuses: ["draft", "rejected"],
        uniqueCustomSlug: validated.customSlug || undefined,
      },
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "CONFLICT_STATUS") {
        return errorResponse(
          "FORBIDDEN",
          "Order pada status saat ini tidak dapat dikirim ke tahap pembayaran.",
        );
      }
      if (err.message === "CONFLICT_SLUG") {
        return errorResponse(
          "INVALID_INPUT",
          "Slug kustom sudah digunakan. Silakan pilih slug lain.",
        );
      }
    }
    throw err;
  }

  return okResponse<SubmitOrderData>({
    orderCode: order.orderCode,
    status: "awaiting_payment",
    acceptedTermsAt: nowIso,
    draftExpiresAt: nextDraftExpiresAt,
    priceIdr: order.priceIdr,
    updatedAt: nowIso,
  });
}

/**
 * 5. Mengunggah satu foto ke folder order Drive dengan validasi MIME, magic bytes, kuota, dan rate limit.
 */
export function handleUploadPhoto(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<UploadPhotoData> {
  const auth = authorizeOrderAccess(body, deps, { allowAdmin: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { order, nowMs } = auth;
  if (auth.actor !== "admin" && !isEditableOrderStatus(order.status)) {
    return errorResponse(
      "FORBIDDEN",
      "Foto hanya dapat diunggah selama order masih bisa diedit.",
    );
  }

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `upload_photo:${order.orderCode}`, ...UPLOAD_PHOTO_RATE_LIMIT },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak unggahan foto. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  const existingPhotos = deps.repo
    .findPhotoAssetsByOrderCode(order.orderCode)
    .filter((a) => a.orderCode === order.orderCode && a.kind === "photo");
  const maxPhotos = getMaxPhotosForTemplate(order.templateId);
  if (existingPhotos.length >= maxPhotos) {
    return errorResponse(
      "INVALID_INPUT",
      `Maksimal ${maxPhotos} foto untuk template ini.`,
    );
  }

  const imageCheck = validateUploadedImage({
    filename: body.filename,
    mime: body.mime,
    dataBase64: body.dataBase64,
    maxBytes: MAX_PHOTO_BYTES,
    fallbackPrefix: "photo",
  });
  if (!imageCheck.ok) {
    return errorResponse("INVALID_INPUT", imageCheck.error);
  }

  const assetId = `ast_${generatePublicId(deps.randomBytes, 12)}`;
  const driveResult = deps.drive.saveOrderPhoto({
    orderCode: order.orderCode,
    existingFolderId: order.driveFolderId || undefined,
    filename: `${assetId}-${imageCheck.safeFilename}`,
    mime: imageCheck.mime,
    bytes: imageCheck.bytes,
  });

  const nowIso = new Date(nowMs).toISOString();
  const assetRecord: AssetFullRecord = {
    assetId,
    orderCode: order.orderCode,
    kind: "photo",
    driveFileId: driveResult.driveFileId,
    mime: imageCheck.mime,
    sizeBytes: imageCheck.sizeBytes,
    createdAt: nowIso,
  };

  try {
    if (driveResult.folderId && driveResult.folderId !== order.driveFolderId) {
      deps.repo.setOrderDriveFolderId(
        order.orderCode,
        driveResult.folderId,
        nowIso,
      );
    }
    deps.repo.addAssetRecord(assetRecord, {
      allowedOrderStatuses:
        auth.actor === "admin"
          ? ADMIN_EDITABLE_ORDER_STATUSES
          : ["draft", "awaiting_payment", "rejected"],
      maxPhotos,
    });
  } catch (err) {
    try {
      deps.drive.removeFilePermanently(driveResult.driveFileId);
    } catch {
      // Abaikan kegagalan pembersihan sekunder agar error utama tetap diteruskan.
    }
    if (err instanceof Error) {
      if (err.message === "CONFLICT_STATUS") {
        return errorResponse(
          "FORBIDDEN",
          "Foto hanya dapat diunggah selama order masih bisa diedit.",
        );
      }
      if (err.message === "QUOTA_EXCEEDED") {
        return errorResponse(
          "INVALID_INPUT",
          `Maksimal ${maxPhotos} foto untuk template ini.`,
        );
      }
    }
    throw err;
  }

  return okResponse<UploadPhotoData>({
    asset: toPublicAssetInfo(assetRecord),
    photoUrl: buildPhotoThumbnailUrl(driveResult.driveFileId),
  });
}

/**
 * 6. Menghapus satu foto milik order dari Drive, Assets, dan referensi content_json.
 */
export function handleDeletePhoto(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<DeletePhotoData> {
  const auth = authorizeOrderAccess(body, deps, { allowAdmin: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { order, nowMs } = auth;
  if (auth.actor !== "admin" && !isEditableOrderStatus(order.status)) {
    return errorResponse(
      "FORBIDDEN",
      "Foto hanya dapat dihapus selama order masih bisa diedit.",
    );
  }

  const assetId =
    typeof body.assetId === "string" ? body.assetId.trim() : "";
  if (assetId.length === 0) {
    return errorResponse("INVALID_INPUT", "assetId tidak boleh kosong.");
  }

  const asset = deps.repo.findAssetById(assetId);
  if (!asset || asset.orderCode !== order.orderCode || asset.kind !== "photo") {
    return errorResponse(
      "NOT_FOUND",
      "Foto tidak ditemukan pada order ini.",
    );
  }

  deps.drive.removeFilePermanently(asset.driveFileId);
  const removed = deps.repo.deleteAssetRecord(asset.assetId);
  if (!removed) {
    return errorResponse(
      "NOT_FOUND",
      "Foto tidak ditemukan pada order ini.",
    );
  }

  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (gift) {
    const content = parseStoredContent(gift.contentJson, order.templateId);
    if (content && Array.isArray(content.photos)) {
      const deletedIdx = content.photos.findIndex(
        (item) => isPlainObject(item) && item.assetId === asset.assetId,
      );
      const nextPhotos = content.photos.filter(
        (item) => !isPlainObject(item) || item.assetId !== asset.assetId,
      );
      let changed = nextPhotos.length !== content.photos.length;
      content.photos = nextPhotos;

      if (isPlainObject(content.scenes)) {
        if (isPlainObject(content.scenes.finale)) {
          const currentPolaroid = content.scenes.finale.polaroidPhotoIndex;
          if (typeof currentPolaroid === "number") {
            let nextPolaroid = currentPolaroid;
            if (
              nextPhotos.length === 0 ||
              (deletedIdx !== -1 && deletedIdx === currentPolaroid)
            ) {
              nextPolaroid = 0;
            } else if (deletedIdx !== -1 && deletedIdx < currentPolaroid) {
              nextPolaroid = currentPolaroid - 1;
            }
            if (nextPolaroid < 0 || nextPolaroid >= nextPhotos.length) {
              nextPolaroid = 0;
            }
            if (nextPolaroid !== currentPolaroid) {
              content.scenes.finale.polaroidPhotoIndex = nextPolaroid;
              changed = true;
            }
          }
        }

        if (
          isPlainObject(content.scenes.timeline) &&
          Array.isArray(content.scenes.timeline.items)
        ) {
          for (const item of content.scenes.timeline.items) {
            if (!isPlainObject(item) || typeof item.photoIndex !== "number") {
              continue;
            }
            const currentIdx = item.photoIndex;
            let nextIdx: number | null = currentIdx;
            if (deletedIdx !== -1 && currentIdx === deletedIdx) {
              nextIdx = null;
            } else if (deletedIdx !== -1 && currentIdx > deletedIdx) {
              nextIdx = currentIdx - 1;
            }
            if (
              nextIdx !== null &&
              (nextIdx < 0 || nextIdx >= nextPhotos.length)
            ) {
              nextIdx = null;
            }
            if (nextIdx !== currentIdx) {
              item.photoIndex = nextIdx;
              changed = true;
            }
          }
        }
      }

      if (changed) {
        deps.repo.updateOrderAndGift({
          orderCode: order.orderCode,
          orderPatch: { updatedAt: new Date(nowMs).toISOString() },
          giftPatch: { contentJson: JSON.stringify(content) },
        });
      }
    }
  }

  return okResponse<DeletePhotoData>({
    deleted: true,
    assetId: asset.assetId,
  });
}

/**
 * 7. Mengunggah bukti pembayaran ke folder privat dan memindahkan order ke status in_review.
 */
export function handleUploadPaymentProof(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<UploadPaymentProofData> {
  const auth = authorizeOrderAccess(body, deps);
  if (!auth.ok) {
    return auth.response;
  }

  const { order, nowMs } = auth;
  if (!isOrderStatus(order.status) || !canTransition(order.status, "in_review")) {
    return errorResponse(
      "FORBIDDEN",
      "Bukti pembayaran hanya dapat diunggah saat order menunggu pembayaran.",
    );
  }

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    {
      key: `upload_payment:${order.orderCode}`,
      ...UPLOAD_PAYMENT_PROOF_RATE_LIMIT,
    },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak percobaan unggah bukti bayar. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (!gift) {
    return errorResponse("NOT_FOUND", "Data gift untuk order ini tidak ditemukan.");
  }

  const buyerNameRes = validateBuyerName(order.buyerName, true);
  if (!buyerNameRes.ok) {
    return errorResponse("INVALID_INPUT", buyerNameRes.error);
  }
  const buyerWaRes = validateBuyerWhatsapp(order.buyerWhatsapp, true);
  if (!buyerWaRes.ok) {
    return errorResponse("INVALID_INPUT", buyerWaRes.error);
  }
  if (order.acceptedTermsAt.trim().length === 0) {
    return errorResponse(
      "INVALID_INPUT",
      "Persetujuan Syarat Layanan dan Kebijakan Privasi belum tercatat.",
    );
  }

  let parsedThemeRaw: unknown;
  try {
    parsedThemeRaw = JSON.parse(gift.themeJson);
  } catch {
    return errorResponse("INVALID_INPUT", "Konfigurasi tema order tidak valid.");
  }
  const themeRes = validateThemeConfig(parsedThemeRaw);
  if (!themeRes.ok) {
    return errorResponse("INVALID_INPUT", themeRes.errors[0]);
  }

  const parsedContent = parseStoredContent(gift.contentJson, order.templateId);
  if (parsedContent === null) {
    return errorResponse("INVALID_INPUT", "Data konten gift belum lengkap atau rusak.");
  }

  const photoAssets = deps.repo.findPhotoAssetsByOrderCode(order.orderCode);
  const allowedAssetIds = new Set(
    photoAssets
      .filter((a) => a.orderCode === order.orderCode && a.kind === "photo")
      .map((a) => a.assetId),
  );
  const contentRes = validateGiftContent(order.templateId, parsedContent, {
    allowedAssetIds,
  });
  if (!contentRes.ok) {
    return errorResponse("INVALID_INPUT", contentRes.errors[0]);
  }

  const trackError = validateActiveLibraryMusicTrack(
    contentRes.value,
    deps.repo,
    true,
  );
  if (trackError !== null) {
    return errorResponse("INVALID_INPUT", trackError);
  }

  const trimmedSlug = gift.customSlug.trim().toLowerCase();
  if (trimmedSlug.length > 0) {
    const slugCheck = validateCustomSlug(trimmedSlug);
    if (!slugCheck.ok) {
      return errorResponse("INVALID_INPUT", slugCheck.error);
    }
    if (isSlugTakenByAnotherOrder(deps.repo, slugCheck.slug, order.orderCode)) {
      return errorResponse(
        "INVALID_INPUT",
        "Slug kustom sudah digunakan. Silakan pilih slug lain.",
      );
    }
  }

  const imageCheck = validateUploadedImage({
    filename: body.filename,
    mime: body.mime,
    dataBase64: body.dataBase64,
    maxBytes: MAX_PAYMENT_PROOF_BYTES,
    fallbackPrefix: "bukti-bayar",
  });
  if (!imageCheck.ok) {
    return errorResponse("INVALID_INPUT", imageCheck.error);
  }

  const driveResult = deps.drive.savePaymentProof({
    orderCode: order.orderCode,
    filename: `${order.orderCode}-${imageCheck.safeFilename}`,
    mime: imageCheck.mime,
    bytes: imageCheck.bytes,
  });

  const nowIso = new Date(nowMs).toISOString();
  const assetRecord: AssetFullRecord = {
    assetId: `ast_${generatePublicId(deps.randomBytes, 12)}`,
    orderCode: order.orderCode,
    kind: "payment_proof",
    driveFileId: driveResult.driveFileId,
    mime: imageCheck.mime,
    sizeBytes: imageCheck.sizeBytes,
    createdAt: nowIso,
  };

  const adminPreviewLink = tryBuildAdminPreviewLink(deps, order.orderCode);

  try {
    deps.repo.recordPaymentProofAndSubmitReview({
      orderCode: order.orderCode,
      asset: assetRecord,
      paymentProofFileId: driveResult.driveFileId,
      paidAt: nowIso,
      updatedAt: nowIso,
      ...(adminPreviewLink.length > 0 ? { adminPreviewLink } : {}),
    });
  } catch (err) {
    try {
      deps.drive.removeFilePermanently(driveResult.driveFileId);
    } catch {
      // Abaikan kegagalan pembersihan sekunder agar error utama tetap diteruskan.
    }
    if (err instanceof Error && err.message === "CONFLICT_STATUS") {
      return errorResponse(
        "FORBIDDEN",
        "Bukti pembayaran hanya dapat diunggah saat order menunggu pembayaran.",
      );
    }
    throw err;
  }

  return okResponse<UploadPaymentProofData>({
    orderCode: order.orderCode,
    status: "in_review",
    paidAt: nowIso,
  });
}

/**
 * 8. Melacak status dan cap waktu order berdasarkan Kode Order saja (tanpa bocor konten).
 */
export function handleTrack(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<TrackOrderData> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const orderCode = normalizeOrderCodeInput(body.orderCode);
  if (!isValidOrderCode(orderCode)) {
    return errorResponse(
      "INVALID_INPUT",
      "Format kode order tidak valid. Contoh: TW-ABCD2345.",
    );
  }

  const perCodeRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `track:${orderCode}`, ...TRACK_PER_CODE_RATE_LIMIT },
    nowMs,
  );
  if (!perCodeRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak percobaan pelacakan untuk kode ini. Coba lagi dalam ${perCodeRl.retryAfterSec} detik.`,
    );
  }

  const globalRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: "track:global", ...TRACK_GLOBAL_RATE_LIMIT },
    nowMs,
  );
  if (!globalRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak permintaan pelacakan. Coba lagi dalam ${globalRl.retryAfterSec} detik.`,
    );
  }

  const order = deps.repo.findOrderByCode(orderCode);
  if (!order || order.status === "deleted") {
    return errorResponse("NOT_FOUND", "Order tidak ditemukan.");
  }

  const gift = deps.repo.findGiftByOrderCode(order.orderCode);

  return okResponse<TrackOrderData>({
    orderCode: order.orderCode,
    templateId: order.templateId,
    status: order.status,
    isSuspended: gift ? gift.isSuspended : false,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    paidAt: order.paidAt,
    reviewedAt: order.reviewedAt,
    draftExpiresAt: order.draftExpiresAt,
    expiresAt: gift ? gift.expiresAt : "",
  });
}

/**
 * 9. Mengambil data preview ber-watermark untuk token kelola yang sah tanpa menambah viewCount.
 */
export function handleGetPreview(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<PreviewOrderData> {
  const auth = authorizeOrderAccess(body, deps, { allowAdmin: true });
  if (!auth.ok) {
    return auth.response;
  }

  const { order } = auth;
  const gift = deps.repo.findGiftByOrderCode(order.orderCode);
  if (!gift) {
    return errorResponse("NOT_FOUND", "Data gift untuk order ini tidak ditemukan.");
  }

  const content = parseStoredContent(gift.contentJson, order.templateId);
  if (content === null) {
    return errorResponse("INTERNAL", "Data konten gift tidak valid.");
  }

  const theme = parseThemeSafely(gift.themeJson);
  const assets = deps.repo.findPhotoAssetsByOrderCode(order.orderCode);
  const photoUrls = buildPhotoUrlMap(order.orderCode, assets);
  const musicTrack = resolveActiveMusicTrack(deps.repo, content);

  return okResponse<PreviewOrderData>({
    orderCode: order.orderCode,
    templateId: order.templateId,
    status: order.status,
    accessMode: auth.actor,
    theme,
    content,
    photoUrls,
    musicTrack,
    draftExpiresAt: order.draftExpiresAt,
  });
}

/**
 * 10. Memeriksa format, aturan kata terlarang, dan ketersediaan custom slug di tab Gifts.
 */
export function handleCheckSlugAvailability(
  body: Record<string, unknown>,
  deps: OrderHandlerDeps,
): ApiResponse<CheckSlugData> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    { key: "check_slug:global", ...CHECK_SLUG_RATE_LIMIT },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak pemeriksaan slug. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  const slugResult = validateCustomSlug(body.slug);
  if (!slugResult.ok) {
    return errorResponse("INVALID_INPUT", slugResult.error);
  }

  let verifiedExcludeOrderCode: string | null = null;
  const rawExclude = normalizeOrderCodeInput(body.excludeOrderCode);
  if (rawExclude.length > 0 && isValidOrderCode(rawExclude)) {
    const adminSig = extractAdminSigInput(body);
    if (adminSig.length > 0) {
      const adminSecret = readValidatedAdminSecret(deps);
      if (
        adminSecret !== null &&
        verifyAdminSignature(adminSecret, rawExclude, adminSig)
      ) {
        const excludeOrder = deps.repo.findOrderByCode(rawExclude);
        if (excludeOrder && excludeOrder.status !== "deleted") {
          verifiedExcludeOrderCode = excludeOrder.orderCode;
        }
      }
    } else {
      const token = extractTokenInput(body);
      const secret = readValidatedHmacSecret(deps);
      if (token.length > 0 && secret !== null) {
        const excludeOrder = deps.repo.findOrderByCode(rawExclude);
        if (
          excludeOrder &&
          excludeOrder.status !== "deleted" &&
          excludeOrder.manageTokenHash.trim().length > 0 &&
          verifyManageToken(secret, token, excludeOrder.manageTokenHash)
        ) {
          verifiedExcludeOrderCode = excludeOrder.orderCode;
        }
      }
    }
  }

  const existingGift = deps.repo.findGiftByCustomSlug(slugResult.slug);
  if (!existingGift) {
    return okResponse<CheckSlugData>({
      available: true,
      slug: slugResult.slug,
    });
  }

  if (
    verifiedExcludeOrderCode !== null &&
    existingGift.orderCode === verifiedExcludeOrderCode
  ) {
    return okResponse<CheckSlugData>({
      available: true,
      slug: slugResult.slug,
    });
  }

  const ownerOrder = deps.repo.findOrderByCode(existingGift.orderCode);
  if (ownerOrder && ownerOrder.status === "deleted") {
    return okResponse<CheckSlugData>({
      available: true,
      slug: slugResult.slug,
    });
  }

  return okResponse<CheckSlugData>({
    available: false,
    slug: slugResult.slug,
  });
}
