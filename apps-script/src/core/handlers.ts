import { type ApiResponse, errorResponse, okResponse } from "./envelope";
import { type GiftThemeConfig, validateThemeConfig } from "./gift-validation";
import {
  type CacheStore,
  checkAndConsumeRateLimit,
  checkAndMarkViewDedupe,
  PUBLIC_CONFIG_CACHE_TTL_SEC,
  UNLOCK_RATE_LIMIT,
  VIEW_GLOBAL_RATE_LIMIT,
  VIEW_PER_GIFT_RATE_LIMIT,
} from "./ratelimit";
import { evaluateGiftAccess } from "./status";
import {
  assertValidHmacSecret,
  createUnlockToken,
  verifyGiftPassword,
  verifyUnlockToken,
} from "./tokens";

export interface GiftRecord {
  publicId: string;
  orderCode: string;
  customSlug: string;
  contentJson: string;
  themeJson: string;
  passwordHash: string;
  passwordSalt: string;
  passwordHint: string;
  activatedAt: string;
  expiresAt: string;
  isSuspended: boolean;
  viewCount: number;
  firstViewedAt: string;
  lastViewedAt: string;
}

export interface OrderRecord {
  orderCode: string;
  templateId: string;
  status: string;
  publicId: string;
}

export interface OrderFullRecord extends OrderRecord {
  manageTokenHash: string;
  buyerName: string;
  buyerWhatsapp: string;
  priceIdr: number;
  paymentProofFileId: string;
  paidAt: string;
  reviewedAt: string;
  rejectReason: string;
  acceptedTermsAt: string;
  draftExpiresAt: string;
  createdAt: string;
  updatedAt: string;
  driveFolderId: string;
  adminPreviewLink: string;
}

export interface AssetRecord {
  assetId: string;
  orderCode: string;
  kind: string;
  driveFileId: string;
  mime: string;
  sizeBytes: number;
}

export interface AssetFullRecord extends AssetRecord {
  createdAt: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  description: string;
  schemaVersion: number;
  isActive: boolean;
  sortOrder: number;
}

export interface MusicTrackRecord {
  trackId: string;
  title: string;
  artist: string;
  licenseSource: string;
  licenseUrl: string;
  filePath: string;
  mood: string;
  durationSec: number;
  isActive: boolean;
}

export interface AuditEntry {
  timestamp: string;
  adminEmail: string;
  action: string;
  orderCode: string;
  detail: string;
}

export interface ReportRecord {
  reportId: string;
  publicId: string;
  reason: string;
  note: string;
  status: string;
  createdAt: string;
}

export interface GiftRepository {
  readSettingsMap(): Record<string, string>;
  listActiveTemplates(): TemplateRecord[];
  listActiveMusicTracks(): MusicTrackRecord[];
  findGiftBySlugOrPublicId(slugOrPid: string): GiftRecord | null;
  findOrderByCode(orderCode: string): OrderRecord | null;
  findPhotoAssetsByOrderCode(orderCode: string): AssetRecord[];
  incrementGiftViewCount(publicId: string, nowIso: string): number;
}

export interface HandlerDeps {
  repo: GiftRepository;
  cache: CacheStore;
  getHmacSecret: () => string;
  nowMs?: () => number;
}

export interface PublicConfigData {
  priceIdr: number;
  adminWa: string;
  qrisUrl: string;
  payInstructions: string;
  termsVersion: string;
  activeDays: number;
  draftDays: number;
  graceDays: number;
  templates: TemplateRecord[];
  musicTracks: MusicTrackRecord[];
}

export interface LockedGiftData {
  locked: true;
  publicId: string;
  templateId: string;
  theme: GiftThemeConfig;
  hint: string;
}

export interface UnlockedGiftData {
  locked: false;
  publicId: string;
  templateId: string;
  theme: GiftThemeConfig;
  content: Record<string, unknown>;
  photoUrls: Record<string, string>;
  musicTrack: MusicTrackRecord | null;
  expiresAt: string;
}

const PUBLIC_CONFIG_CACHE_KEY = "public_config_v1";
const MAX_SLUG_LENGTH = 120;
const MAX_PASSWORD_LENGTH = 100;
export const DEFAULT_THEME: GiftThemeConfig = { presetId: "rose", motion: "calm" };

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePositiveIntSetting(
  raw: string | undefined,
  fallback: number,
): number {
  if (typeof raw !== "string") {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return fallback;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeSlug(raw: unknown): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const normalized = raw.trim().replace(/\/+$/, "");
  if (normalized.length === 0 || normalized.length > MAX_SLUG_LENGTH) {
    return null;
  }
  return normalized;
}

export function parseThemeSafely(rawThemeJson: string): GiftThemeConfig {
  if (typeof rawThemeJson !== "string" || rawThemeJson.trim().length === 0) {
    return { ...DEFAULT_THEME };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawThemeJson);
  } catch {
    return { ...DEFAULT_THEME };
  }
  const validated = validateThemeConfig(parsed);
  return validated.ok ? validated.value : { ...DEFAULT_THEME };
}

export function readValidatedHmacSecret(deps: {
  getHmacSecret: () => string;
}): string | null {
  try {
    const secret = deps.getHmacSecret();
    assertValidHmacSecret(secret);
    return secret;
  } catch {
    return null;
  }
}

export function buildPhotoThumbnailUrl(driveFileId: string): string {
  return (
    "https://drive.google.com/thumbnail?id=" +
    encodeURIComponent(driveFileId) +
    "&sz=w1600"
  );
}

export function buildPhotoUrlMap(
  orderCode: string,
  assets: readonly AssetRecord[],
): Record<string, string> {
  const photoUrls: Record<string, string> = {};
  for (const asset of assets) {
    const assetId =
      typeof asset.assetId === "string" ? asset.assetId.trim() : "";
    const driveFileId =
      typeof asset.driveFileId === "string" ? asset.driveFileId.trim() : "";
    if (
      asset.orderCode === orderCode &&
      asset.kind === "photo" &&
      assetId.length > 0 &&
      driveFileId.length > 0
    ) {
      photoUrls[assetId] = buildPhotoThumbnailUrl(driveFileId);
    }
  }
  return photoUrls;
}

export function resolveActiveMusicTrack(
  repo: Pick<GiftRepository, "listActiveMusicTracks">,
  content: Record<string, unknown>,
): MusicTrackRecord | null {
  const rawMusic = isPlainObject(content.music) ? content.music : null;
  if (
    rawMusic &&
    rawMusic.mode === "library" &&
    typeof rawMusic.trackId === "string" &&
    rawMusic.trackId.trim().length > 0
  ) {
    const targetTrackId = rawMusic.trackId.trim();
    const activeTracks = repo.listActiveMusicTracks();
    return (
      activeTracks.find((t) => t.isActive && t.trackId === targetTrackId) ?? null
    );
  }
  return null;
}

type AccessibleGiftLookup =
  | { ok: true; gift: GiftRecord; order: OrderRecord }
  | { ok: false; response: ApiResponse<never> };

function resolveAccessibleGift(
  rawSlug: unknown,
  deps: HandlerDeps,
  nowMs: number,
): AccessibleGiftLookup {
  const slug = normalizeSlug(rawSlug);
  if (slug === null) {
    return {
      ok: false,
      response: errorResponse("INVALID_INPUT", "Slug atau ID gift tidak valid."),
    };
  }

  const gift = deps.repo.findGiftBySlugOrPublicId(slug);
  if (
    !gift ||
    gift.publicId.trim().length === 0 ||
    gift.orderCode.trim().length === 0
  ) {
    return {
      ok: false,
      response: errorResponse("NOT_FOUND", "Gift tidak ditemukan."),
    };
  }

  const order = deps.repo.findOrderByCode(gift.orderCode);
  if (!order) {
    return {
      ok: false,
      response: errorResponse("NOT_FOUND", "Gift tidak ditemukan atau belum aktif."),
    };
  }

  const access = evaluateGiftAccess({
    orderStatus: order.status,
    isSuspended: gift.isSuspended,
    expiresAt: gift.expiresAt,
    nowMs,
  });
  if (!access.allowed) {
    return {
      ok: false,
      response: errorResponse(access.code, access.message),
    };
  }

  return { ok: true, gift, order };
}

function tryReadCachedPublicConfig(cache: CacheStore): PublicConfigData | null {
  const raw = cache.get(PUBLIC_CONFIG_CACHE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      !isPlainObject(parsed) ||
      typeof parsed.priceIdr !== "number" ||
      !Array.isArray(parsed.templates) ||
      !Array.isArray(parsed.musicTracks)
    ) {
      return null;
    }
    return parsed as unknown as PublicConfigData;
  } catch {
    return null;
  }
}

/**
 * Mengembalikan konfigurasi publik (harga, kontak admin, template & musik aktif)
 * dengan caching 5 menit.
 */
export function handleGetPublicConfig(
  deps: HandlerDeps,
): ApiResponse<PublicConfigData> {
  const cached = tryReadCachedPublicConfig(deps.cache);
  if (cached !== null) {
    return okResponse(cached);
  }

  const settings = deps.repo.readSettingsMap();
  const templates = deps.repo
    .listActiveTemplates()
    .filter((t) => t.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const musicTracks = deps.repo.listActiveMusicTracks().filter((m) => m.isActive);

  const data: PublicConfigData = {
    priceIdr: parsePositiveIntSetting(settings.price_idr, 35000),
    adminWa: (settings.admin_wa ?? "").trim(),
    qrisUrl: (settings.qris_url ?? "").trim(),
    payInstructions: (settings.pay_instructions ?? "").trim(),
    termsVersion: (settings.terms_version ?? "").trim(),
    activeDays: parsePositiveIntSetting(settings.active_days, 365),
    draftDays: parsePositiveIntSetting(settings.draft_days, 7),
    graceDays: parsePositiveIntSetting(settings.grace_days, 30),
    templates,
    musicTracks,
  };

  deps.cache.put(
    PUBLIC_CONFIG_CACHE_KEY,
    JSON.stringify(data),
    PUBLIC_CONFIG_CACHE_TTL_SEC,
  );

  return okResponse(data);
}

export type PasswordProtectionState =
  | { kind: "none" }
  | { kind: "protected" }
  | { kind: "corrupt"; response: ApiResponse<never> };

export function inspectPasswordProtection(
  gift: GiftRecord,
): PasswordProtectionState {
  const hasHash = gift.passwordHash.trim().length > 0;
  const hasSalt = gift.passwordSalt.trim().length > 0;
  if (hasHash !== hasSalt) {
    return {
      kind: "corrupt",
      response: errorResponse(
        "INTERNAL",
        "Konfigurasi kata sandi gift tidak valid.",
      ),
    };
  }
  if (hasHash && hasSalt) {
    return { kind: "protected" };
  }
  return { kind: "none" };
}

/**
 * Mengambil data gift aktif. Gift ber-password tanpa unlockToken yang valid
 * hanya mengembalikan metadata aman tanpa konten, foto, atau ID file Drive.
 */
export function handleGetGift(
  body: Record<string, unknown>,
  deps: HandlerDeps,
): ApiResponse<LockedGiftData | UnlockedGiftData> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const resolved = resolveAccessibleGift(body.slug, deps, nowMs);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { gift, order } = resolved;
  const passwordState = inspectPasswordProtection(gift);
  if (passwordState.kind === "corrupt") {
    return passwordState.response;
  }

  const theme = parseThemeSafely(gift.themeJson);

  if (passwordState.kind === "protected") {
    const secret = readValidatedHmacSecret(deps);
    if (secret === null) {
      return errorResponse(
        "INTERNAL",
        "Konfigurasi keamanan server belum tersedia.",
      );
    }

    const rawUnlockToken =
      typeof body.unlockToken === "string" ? body.unlockToken.trim() : "";
    const unlockToken = rawUnlockToken.length > 512 ? "" : rawUnlockToken;
    const verification =
      unlockToken.length > 0
        ? verifyUnlockToken(secret, unlockToken, gift.publicId, nowMs)
        : null;

    if (!verification || !verification.valid) {
      return okResponse<LockedGiftData>({
        locked: true,
        publicId: gift.publicId,
        templateId: order.templateId,
        theme,
        hint: gift.passwordHint ?? "",
      });
    }
  }

  let parsedContent: unknown;
  try {
    parsedContent = JSON.parse(gift.contentJson);
  } catch {
    return errorResponse("INTERNAL", "Data konten gift tidak valid.");
  }
  if (!isPlainObject(parsedContent)) {
    return errorResponse("INTERNAL", "Data konten gift tidak valid.");
  }

  const assets = deps.repo.findPhotoAssetsByOrderCode(gift.orderCode);
  const photoUrls = buildPhotoUrlMap(gift.orderCode, assets);
  const musicTrack = resolveActiveMusicTrack(deps.repo, parsedContent);

  return okResponse<UnlockedGiftData>({
    locked: false,
    publicId: gift.publicId,
    templateId: order.templateId,
    theme,
    content: parsedContent,
    photoUrls,
    musicTrack,
    expiresAt: gift.expiresAt,
  });
}

/**
 * Memverifikasi kata sandi gift dengan rate limit 5 percobaan / 15 menit per gift
 * dan menerbitkan unlockToken berumur pendek.
 */
export function handleUnlock(
  body: Record<string, unknown>,
  deps: HandlerDeps,
): ApiResponse<{ unlockToken: string; expiresAt: number }> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const password = typeof body.password === "string" ? body.password : "";
  if (password.trim().length === 0) {
    return errorResponse("INVALID_INPUT", "Kata sandi tidak boleh kosong.");
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return errorResponse(
      "INVALID_INPUT",
      `Kata sandi maksimal ${MAX_PASSWORD_LENGTH} karakter.`,
    );
  }

  const resolved = resolveAccessibleGift(body.slug, deps, nowMs);
  if (!resolved.ok) {
    return resolved.response;
  }

  const { gift } = resolved;
  const passwordState = inspectPasswordProtection(gift);
  if (passwordState.kind === "corrupt") {
    return passwordState.response;
  }
  if (passwordState.kind === "none") {
    return errorResponse("INVALID_INPUT", "Gift ini tidak memerlukan kata sandi.");
  }

  const secret = readValidatedHmacSecret(deps);
  if (secret === null) {
    return errorResponse(
      "INTERNAL",
      "Konfigurasi keamanan server belum tersedia.",
    );
  }

  const rl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `unlock:${gift.publicId}`, ...UNLOCK_RATE_LIMIT, atomic: true },
    nowMs,
  );
  if (!rl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak percobaan kata sandi. Coba lagi dalam ${rl.retryAfterSec} detik.`,
    );
  }

  const passwordValid = verifyGiftPassword(
    secret,
    gift.passwordSalt,
    password,
    gift.passwordHash,
  );
  if (!passwordValid) {
    return errorResponse("FORBIDDEN", "Kata sandi tidak sesuai.");
  }

  const created = createUnlockToken(secret, gift.publicId, nowMs);
  return okResponse({
    unlockToken: created.token,
    expiresAt: created.expiresAt,
  });
}

/**
 * Mencatat pembukaan gift aktif dengan deduplikasi 30 menit per viewerKey.
 * Gift tidak ditemukan, expired, atau suspended diabaikan tanpa menulis ke Sheet.
 */
export function handleView(
  body: Record<string, unknown>,
  deps: HandlerDeps,
): ApiResponse<{ counted: boolean }> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const publicId =
    typeof body.publicId === "string" ? body.publicId.trim() : "";
  const viewerKey =
    typeof body.viewerKey === "string" ? body.viewerKey.trim() : "";

  if (publicId.length === 0) {
    return errorResponse("INVALID_INPUT", "publicId tidak boleh kosong.");
  }
  if (publicId.length > MAX_SLUG_LENGTH) {
    return errorResponse(
      "INVALID_INPUT",
      `publicId maksimal ${MAX_SLUG_LENGTH} karakter.`,
    );
  }
  if (viewerKey.length === 0) {
    return errorResponse("INVALID_INPUT", "viewerKey tidak boleh kosong.");
  }
  if (viewerKey.length > MAX_SLUG_LENGTH) {
    return errorResponse(
      "INVALID_INPUT",
      `viewerKey maksimal ${MAX_SLUG_LENGTH} karakter.`,
    );
  }

  const perGiftRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `view_rl:${publicId}`, ...VIEW_PER_GIFT_RATE_LIMIT },
    nowMs,
  );
  if (!perGiftRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak permintaan view untuk gift ini. Coba lagi dalam ${perGiftRl.retryAfterSec} detik.`,
    );
  }

  const globalRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: "view_rl:global", ...VIEW_GLOBAL_RATE_LIMIT },
    nowMs,
  );
  if (!globalRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak permintaan view saat ini. Coba lagi dalam ${globalRl.retryAfterSec} detik.`,
    );
  }

  const gift = deps.repo.findGiftBySlugOrPublicId(publicId);
  if (!gift || gift.publicId !== publicId) {
    return okResponse({ counted: false });
  }

  const order = deps.repo.findOrderByCode(gift.orderCode);
  if (!order) {
    return okResponse({ counted: false });
  }

  const access = evaluateGiftAccess({
    orderStatus: order.status,
    isSuspended: gift.isSuspended,
    expiresAt: gift.expiresAt,
    nowMs,
  });
  if (!access.allowed) {
    return okResponse({ counted: false });
  }

  const dedupe = checkAndMarkViewDedupe(deps.cache, gift.publicId, viewerKey);
  if (!dedupe.shouldCount) {
    return okResponse({ counted: false });
  }

  deps.repo.incrementGiftViewCount(
    gift.publicId,
    new Date(nowMs).toISOString(),
  );
  return okResponse({ counted: true });
}
