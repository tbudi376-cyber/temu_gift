import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Preview Gift — Temu Waktu Gift",
  description:
    "Tampilan Preview ber-watermark untuk memeriksa isi gift Anda sebelum diaktifkan oleh Admin.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return children;
}
