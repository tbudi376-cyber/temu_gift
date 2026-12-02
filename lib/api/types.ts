import type { GiftThemeConfig } from "../themes";

export type ApiErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "LOCKED"
  | "EXPIRED"
  | "SUSPENDED"
  | "RATE_LIMITED"
  | "SERVER_BUSY"
  | "INTERNAL";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

export interface PingResult {
  status: "ok";
  service: string;
  phase: number;
  method: "GET" | "POST";
  timestamp: string;
  serverMs: number;
}

export interface PublicTemplateItem {
  id: string;
  name: string;
  description: string;
  schemaVersion: number;
  isActive: boolean;
  sortOrder: number;
}

export interface PublicMusicTrack {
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

export interface PublicConfigData {
  priceIdr: number;
  adminWa: string;
  qrisUrl: string;
  payInstructions: string;
  termsVersion: string;
  activeDays: number;
  draftDays: number;
  graceDays: number;
  templates: PublicTemplateItem[];
  musicTracks: PublicMusicTrack[];
}

export interface GiftMusicConfig {
  mode: "none" | "library" | "embed";
  trackId?: string;
  embedUrl?: string;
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
  musicTrack: PublicMusicTrack | null;
  expiresAt: string;
}

export type GetGiftResult = LockedGiftData | UnlockedGiftData;

export interface GetGiftInput {
  slug: string;
  unlockToken?: string;
}

export interface UnlockInput {
  slug: string;
  password: string;
}

export interface UnlockResult {
  unlockToken: string;
  expiresAt: number;
}

export interface ViewInput {
  publicId: string;
  viewerKey: string;
}

export interface ViewResult {
  counted: boolean;
}

export type OrderStatus =
  | "draft"
  | "awaiting_payment"
  | "in_review"
  | "active"
  | "expired"
  | "rejected"
  | "deleted";

export interface OrderPhotoAsset {
  assetId: string;
  kind: string;
  mime: string;
  sizeBytes: number;
  createdAt: string;
}

export interface CreateOrderInput {
  templateId: string;
  turnstileToken?: string;
  honeypot?: string;
}

export interface CreateOrderResult {
  orderCode: string;
  manageToken: string;
  templateId: string;
  status: "draft";
  draftExpiresAt: string;
  priceIdr: number;
}

export interface GetOrderInput {
  orderCode: string;
  token?: string;
  adminSig?: string;
}

export interface GetOrderResult {
  orderCode: string;
  templateId: string;
  status: OrderStatus | string;
  canEdit: boolean;
  accessMode?: "buyer" | "admin";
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
  photos: OrderPhotoAsset[];
  photoUrls: Record<string, string>;
  expiresAt: string;
  isSuspended: boolean;
}

export interface SaveOrderInput {
  orderCode: string;
  token?: string;
  adminSig?: string;
  buyerName?: string;
  buyerWhatsapp?: string;
  theme?: GiftThemeConfig;
  content?: Record<string, unknown>;
  customSlug?: string;
  password?: string;
  passwordHint?: string;
  clearPassword?: boolean;
}

export interface SaveOrderResult {
  orderCode: string;
  status: OrderStatus | string;
  updatedAt: string;
  customSlug: string;
  hasPassword: boolean;
  passwordHint: string;
  buyerName: string;
  buyerWhatsapp: string;
}

export interface SubmitOrderInput {
  orderCode: string;
  token: string;
  acceptedTerms: boolean;
  buyerName?: string;
  buyerWhatsapp?: string;
  theme?: GiftThemeConfig;
  content?: Record<string, unknown>;
  customSlug?: string;
  password?: string;
  passwordHint?: string;
  clearPassword?: boolean;
}

export interface SubmitOrderResult {
  orderCode: string;
  status: "awaiting_payment";
  acceptedTermsAt: string;
  draftExpiresAt: string;
  priceIdr: number;
  updatedAt: string;
}

export interface UploadPhotoInput {
  orderCode: string;
  token?: string;
  adminSig?: string;
  filename: string;
  mime: string;
  dataBase64: string;
}

export interface UploadPhotoResult {
  asset: OrderPhotoAsset;
  photoUrl: string;
}

export interface DeletePhotoInput {
  orderCode: string;
  token?: string;
  adminSig?: string;
  assetId: string;
}

export interface DeletePhotoResult {
  deleted: true;
  assetId: string;
}

export interface UploadPaymentProofInput {
  orderCode: string;
  token: string;
  filename: string;
  mime: string;
  dataBase64: string;
}

export interface UploadPaymentProofResult {
  orderCode: string;
  status: "in_review";
  paidAt: string;
}

export interface TrackOrderInput {
  orderCode: string;
}

export interface TrackOrderResult {
  orderCode: string;
  templateId: string;
  status: OrderStatus | string;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
  paidAt: string;
  reviewedAt: string;
  draftExpiresAt: string;
  expiresAt: string;
}

export interface GetPreviewInput {
  orderCode: string;
  token?: string;
  adminSig?: string;
}

export interface GetPreviewResult {
  orderCode: string;
  templateId: string;
  status: OrderStatus | string;
  accessMode?: "buyer" | "admin";
  theme: GiftThemeConfig;
  content: Record<string, unknown>;
  photoUrls: Record<string, string>;
  musicTrack: PublicMusicTrack | null;
  draftExpiresAt: string;
}

export interface CheckSlugInput {
  slug: string;
  excludeOrderCode?: string;
  token?: string;
  adminSig?: string;
}

export interface CheckSlugResult {
  available: boolean;
  slug: string;
}

export type ReportReason =
  | "harassment"
  | "unauthorized_photo"
  | "inappropriate_content"
  | "hate_speech"
  | "spam_scam"
  | "other";

export interface ReportInput {
  publicId: string;
  reason: ReportReason;
  note?: string;
  turnstileToken?: string;
  honeypot?: string;
}

export interface ReportResult {
  reportId: string;
  status: "open";
  createdAt: string;
}

export interface GiftApi {
  ping(): Promise<ApiResponse<PingResult>>;
  getPublicConfig(): Promise<ApiResponse<PublicConfigData>>;
  getGift(input: GetGiftInput): Promise<ApiResponse<GetGiftResult>>;
  unlock(input: UnlockInput): Promise<ApiResponse<UnlockResult>>;
  view(input: ViewInput): Promise<ApiResponse<ViewResult>>;
  createOrder(input: CreateOrderInput): Promise<ApiResponse<CreateOrderResult>>;
  getOrder(input: GetOrderInput): Promise<ApiResponse<GetOrderResult>>;
  saveOrder(input: SaveOrderInput): Promise<ApiResponse<SaveOrderResult>>;
  submitOrder(input: SubmitOrderInput): Promise<ApiResponse<SubmitOrderResult>>;
  uploadPhoto(input: UploadPhotoInput): Promise<ApiResponse<UploadPhotoResult>>;
  deletePhoto(input: DeletePhotoInput): Promise<ApiResponse<DeletePhotoResult>>;
  uploadPaymentProof(
    input: UploadPaymentProofInput,
  ): Promise<ApiResponse<UploadPaymentProofResult>>;
  track(input: TrackOrderInput): Promise<ApiResponse<TrackOrderResult>>;
  getPreview(input: GetPreviewInput): Promise<ApiResponse<GetPreviewResult>>;
  checkSlugAvailability(
    input: CheckSlugInput,
  ): Promise<ApiResponse<CheckSlugResult>>;
  report(input: ReportInput): Promise<ApiResponse<ReportResult>>;
}
