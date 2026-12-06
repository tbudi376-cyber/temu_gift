import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";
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

  const title =
    template.id === "birthday-story"
      ? "Temu Waktu Gift — Demo Birthday Story"
      : `Temu Waktu Gift — Demo ${template.name}`;

  return {
    title,
    description: template.description,
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: "Temu Waktu Gift",
      title,
      description: template.description,
      images: [
        {
          url: OG_DEFAULT_IMAGE_PATH,
          width: OG_DEFAULT_IMAGE_WIDTH,
          height: OG_DEFAULT_IMAGE_HEIGHT,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: template.description,
      images: [OG_DEFAULT_IMAGE_PATH],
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
