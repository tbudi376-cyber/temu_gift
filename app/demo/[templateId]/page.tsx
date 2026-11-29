import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAvailableTemplateIds, getTemplate } from "@/templates";
import { DemoPlayerClient } from "./DemoPlayerClient";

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
      title: "Temu Waktu Gift — Demo Template",
    };
  }

  return {
    title:
      template.id === "birthday-story"
        ? "Temu Waktu Gift — Demo Birthday Story"
        : `Temu Waktu Gift — Demo ${template.name}`,
    description: template.description,
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function DemoTemplatePage({
  params,
}: {
  params: Promise<{ templateId: string }>;
}) {
  const { templateId } = await params;
  const template = getTemplate(templateId);

  if (!template) {
    notFound();
  }

  return <DemoPlayerClient templateId={template.id} />;
}
