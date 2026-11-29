import type { ComponentType } from "react";
import type { z } from "zod";
import type { ResolvedTheme } from "@/lib/themes";

export const TEMPLATE_IDS = ["birthday-story"] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface SceneProps<TContent = Record<string, unknown>> {
  content: TContent;
  theme: ResolvedTheme;
  photoUrls: Record<string, string>;
  onNext: () => void;
  onRestart?: () => void;
}

export interface SceneDefinition<TContent = Record<string, unknown>> {
  id: string;
  label: string;
  isEnabled: (content: TContent) => boolean;
  component: ComponentType<SceneProps<TContent>>;
}

export interface TemplateDefinition<TContent = Record<string, unknown>> {
  id: TemplateId;
  name: string;
  description: string;
  schemaVersion: number;
  contentSchema: z.ZodType<TContent, unknown>;
  scenes: readonly SceneDefinition<TContent>[];
  demoContent: TContent;
  demoPhotoUrls: Record<string, string>;
}
