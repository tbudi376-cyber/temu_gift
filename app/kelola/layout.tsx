import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Tautan Kelola Order — Temu Waktu Gift",
  description:
    "Kelola isi gift, periksa Preview, dan unggah bukti pembayaran melalui Tautan Kelola pribadi Anda.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function KelolaLayout({ children }: { children: ReactNode }) {
  return children;
}
