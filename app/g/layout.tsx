import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Temu Waktu Gift",
  description: "Hadiah digital personal dari Temu Waktu Gift.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function GiftLayout({ children }: { children: ReactNode }) {
  return children;
}
