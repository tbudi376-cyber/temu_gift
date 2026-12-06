import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";

const GIFT_TITLE = "Temu Waktu Gift";
const GIFT_DESCRIPTION =
  "Seseorang menyiapkan hadiah digital personal untukmu di Temu Waktu Gift.";

export const metadata: Metadata = {
  title: GIFT_TITLE,
  description: GIFT_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Temu Waktu Gift",
    title: GIFT_TITLE,
    description: GIFT_DESCRIPTION,
    images: [
      {
        url: OG_DEFAULT_IMAGE_PATH,
        width: OG_DEFAULT_IMAGE_WIDTH,
        height: OG_DEFAULT_IMAGE_HEIGHT,
        alt: "Temu Waktu Gift",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: GIFT_TITLE,
    description: GIFT_DESCRIPTION,
    images: [OG_DEFAULT_IMAGE_PATH],
  },
};

export default function GiftLayout({ children }: { children: ReactNode }) {
  return children;
}
