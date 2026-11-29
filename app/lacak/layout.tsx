import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Lacak Status Order — Temu Waktu Gift",
  description:
    "Lacak status terkini order gift Anda di Temu Waktu Gift menggunakan Kode Order tanpa menampilkan isi gift.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LacakLayout({ children }: { children: ReactNode }) {
  return children;
}
