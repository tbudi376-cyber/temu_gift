import { anniversaryTemplate } from "./anniversary";
import type { AnniversaryContent } from "./anniversary/schema";
import { birthdayStoryTemplate } from "./birthday-story";
import type { BirthdayStoryContent } from "./birthday-story/schema";
import { greetingLiteTemplate } from "./greeting-lite";
import type { GreetingLiteContent } from "./greeting-lite/schema";
import { TEMPLATE_IDS, type TemplateDefinition, type TemplateId } from "./types";

export type AnyGiftContent =
  | BirthdayStoryContent
  | AnniversaryContent
  | GreetingLiteContent;

export interface TemplateRegistryMap {
  "birthday-story": TemplateDefinition<BirthdayStoryContent>;
  anniversary: TemplateDefinition<AnniversaryContent>;
  "greeting-lite": TemplateDefinition<GreetingLiteContent>;
}

export type RegisteredTemplate = TemplateRegistryMap[TemplateId];

/**
 * Registry resmi seluruh template aktif pada Temu Waktu Gift.
 */
export const TEMPLATE_REGISTRY: TemplateRegistryMap = {
  "birthday-story": birthdayStoryTemplate,
  anniversary: anniversaryTemplate,
  "greeting-lite": greetingLiteTemplate,
};

/**
 * Mengambil definisi template berdasarkan ID secara aman, atau null bila tidak terdaftar.
 */
export function getTemplate(id: string): RegisteredTemplate | null {
  if (!Object.prototype.hasOwnProperty.call(TEMPLATE_REGISTRY, id)) {
    return null;
  }
  return TEMPLATE_REGISTRY[id as TemplateId];
}

/**
 * Mengembalikan seluruh definisi template yang tersedia sesuai urutan resmi.
 */
export function getAvailableTemplates(): RegisteredTemplate[] {
  return TEMPLATE_IDS.map((id) => TEMPLATE_REGISTRY[id]);
}

/**
 * Mengembalikan daftar ID template yang tersedia.
 */
export function getAvailableTemplateIds(): TemplateId[] {
  return [...TEMPLATE_IDS];
}
