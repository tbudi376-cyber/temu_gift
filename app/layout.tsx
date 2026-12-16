import type { Metadata } from "next";
import {
  Caveat,
  Fredoka,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import {
  getSiteUrl,
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

const caveat = Caveat({
  variable: "--font-script",
  subsets: ["latin"],
  display: "swap",
});

const fredoka = Fredoka({
  weight: ["500", "600", "700"],
  variable: "--font-playful",
  subsets: ["latin"],
  display: "swap",
});

const DEFAULT_TITLE = "Temu Waktu Gift";
const DEFAULT_DESCRIPTION =
  "Hadiah digital interaktif berbasis tautan untuk momen ulang tahun, anniversary, dan ucapan berkesan.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Temu Waktu Gift",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: OG_DEFAULT_IMAGE_PATH,
        width: OG_DEFAULT_IMAGE_WIDTH,
        height: OG_DEFAULT_IMAGE_HEIGHT,
        alt: "Temu Waktu Gift — Hadiah digital personal dalam satu tautan",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [OG_DEFAULT_IMAGE_PATH],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${playfairDisplay.variable} ${caveat.variable} ${fredoka.variable}`}
    >
      <body className="min-h-screen antialiased font-sans">{children}</body>
    </html>
  );
}
