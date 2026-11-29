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

export interface GiftApi {
  ping(): Promise<ApiResponse<PingResult>>;
  getPublicConfig(): Promise<ApiResponse<PublicConfigData>>;
  getGift(input: GetGiftInput): Promise<ApiResponse<GetGiftResult>>;
  unlock(input: UnlockInput): Promise<ApiResponse<UnlockResult>>;
  view(input: ViewInput): Promise<ApiResponse<ViewResult>>;
}
