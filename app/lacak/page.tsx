"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

function subscribeNoop(): () => void {
  return () => {};
}

export default function LacakPlaceholderPage() {
  const pathname = useSyncExternalStore(
    subscribeNoop,
    () => window.location.pathname,
    () => "",
  );

  return (
    <main className="mx-auto max-w-xl px-4 py-10 space-y-4">
      <h1 className="text-xl font-bold">Placeholder Lacak Order — Fase 0</h1>
      <p className="text-sm text-stone-600">
        Rute klien untuk target <code>/lacak/*</code>. Pathname:{" "}
        <code>{pathname || "(memuat...)"}</code>
      </p>
      <Link href="/" className="text-sm underline">
        Kembali ke beranda
      </Link>
    </main>
  );
}
