import type { ComponentType } from "react";
import type { z } from "zod";
import type { PublicMusicTrack } from "@/lib/api/types";
import type { GiftThemeConfig, ResolvedTheme } from "@/lib/themes";

export const TEMPLATE_IDS = ["birthday-story"] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const ALL_TEMPLATE_IDS = [
  "birthday-story",
  "anniversary",
  "greeting-lite",
] as const;

export type AllTemplateId = (typeof ALL_TEMPLATE_IDS)[number];

export const FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "intro_lines",
  "quiz_editor",
  "letter_editor",
  "timeline_editor",
  "gallery_toggle",
  "letter_text_editor",
  "interactive_editor",
  "occasion_picker",
  "photos_toggle",
  "photo_gallery",
  "theme_picker",
  "music_picker",
  "password_pair",
  "custom_slug",
  "buyer_contact",
  "terms_acceptance",
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface FormFieldDefinition {
  id: string;
  name: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  placeholder?: string;
  helperText?: string;
  maxLength?: number;
  maxItems?: number;
}

export interface FormStepDefinition {
  id: string;
  title: string;
  description: string;
  fields: readonly FormFieldDefinition[];
  adminEditable?: boolean;
}

export interface SceneProps<TContent = Record<string, unknown>> {
  content: TContent;
  theme: ResolvedTheme;
  photoUrls: Record<string, string>;
  onNext: () => void;
  onRestart?: () => void;
}

export interface ScrollExperienceProps<TContent = Record<string, unknown>> {
  content: TContent;
  theme: ResolvedTheme;
  photoUrls: Record<string, string>;
  onFirstSceneStart?: () => void;
  onRestart?: () => void;
}

export interface SceneDefinition<TContent = Record<string, unknown>> {
  id: string;
  label: string;
  isEnabled: (content: TContent) => boolean;
  component: ComponentType<SceneProps<TContent>>;
}

export interface TemplateDefinition<TContent = Record<string, unknown>> {
  id: AllTemplateId;
  name: string;
  description: string;
  schemaVersion: number;
  maxPhotos: number;
  contentSchema: z.ZodType<TContent, unknown>;
  scenes: readonly SceneDefinition<TContent>[];
  formSteps: readonly FormStepDefinition[];
  createEmptyContent: () => TContent;
  demoContent: TContent;
  demoPhotoUrls: Record<string, string>;
  presentation?: "steps" | "scroll";
  scrollComponent?: ComponentType<ScrollExperienceProps<TContent>>;
  defaultTheme?: GiftThemeConfig;
  demoMusicTrack?: PublicMusicTrack | null;
}
