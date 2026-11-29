import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Pesan Gift — Temu Waktu Gift",
  description:
    "Susun isi hadiah digital personal Anda dan dapatkan Tautan Kelola untuk pembayaran serta Preview.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PesanLayout({ children }: { children: ReactNode }) {
  return children;
}
