import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAvailableTemplateIds, getTemplate } from "@/templates";
import { OrderWizardClient } from "./OrderWizardClient";

export const dynamicParams = false;

export function generateStaticParams() {
  return getAvailableTemplateIds().map((templateId) => ({ templateId }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ templateId: string }>;
}): Promise<Metadata> {
  const { templateId } = await params;
  const template = getTemplate(templateId);

  if (!template) {
    return {
      title: "Pesan Gift — Temu Waktu Gift",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: `Pesan ${template.name} — Temu Waktu Gift`,
    description: template.description,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function PesanTemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;
  const template = getTemplate(templateId);

  if (!template) {
    notFound();
  }

  return <OrderWizardClient templateId={template.id} />;
}
