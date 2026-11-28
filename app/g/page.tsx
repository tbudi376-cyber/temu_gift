"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]{10,120}$/;

function subscribeNoop(): () => void {
  return () => {};
}

function extractSlugFromPathname(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, "");
  if (withoutTrailing === "/g" || !withoutTrailing.startsWith("/g/")) {
    return "";
  }
  const rawSlug = withoutTrailing.slice(3);
  try {
    return decodeURIComponent(rawSlug);
  } catch {
    return rawSlug;
  }
}

export default function GiftPlaceholderPage() {
  const pathname = useSyncExternalStore(
    subscribeNoop,
    () => window.location.pathname,
    () => "",
  );
  const search = useSyncExternalStore(
    subscribeNoop,
    () => window.location.search,
    () => "",
  );

  const slug = pathname ? extractSlugFromPathname(pathname) : "";
  const rawImgParam = search ? new URLSearchParams(search).get("img") ?? "" : "";
  const validDriveId = DRIVE_ID_PATTERN.test(rawImgParam) ? rawImgParam : "";
  const thumbnailUrl = validDriveId
    ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(validDriveId)}&sz=w1600`
    : "";

  const [imgStatus, setImgStatus] = useState<"idle" | "loaded" | "error">(
    "idle",
  );

  return (
    <main className="mx-auto max-w-xl px-4 py-10 space-y-6">
      <div className="space-y-2 border-b border-stone-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Fase 0 · Placeholder Rute Gift
        </p>
        <h1 className="text-2xl font-bold text-stone-900">
          Verifikasi Rute <code>/g/*</code> &amp; Foto Drive
        </h1>
      </div>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-2 text-sm">
        <p>
          <span className="font-medium text-stone-600">Pathname:</span>{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5">
            {pathname || "(memuat di browser...)"}
          </code>
        </p>
        <p>
          <span className="font-medium text-stone-600">Slug terbaca:</span>{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5">
            {slug || "(kosong — tambahkan /g/<slug>)"}
          </code>
        </p>
      </section>

      {thumbnailUrl && (
        <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
          <h2 className="text-base font-semibold">
            Spike (e) — Pratinjau Thumbnail Google Drive
          </h2>
          <p className="break-all text-xs text-stone-600">{thumbnailUrl}</p>
          <p className="text-sm font-medium">
            Status muat gambar:{" "}
            {imgStatus === "loaded"
              ? "Berhasil tampil"
              : imgStatus === "error"
                ? "Gagal dimuat (periksa akses Drive atau CSP)"
                : "Memuat..."}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnailUrl}
            alt="Gambar uji spike Google Drive"
            onLoad={() => setImgStatus("loaded")}
            onError={() => setImgStatus("error")}
            className="w-full rounded-lg border border-stone-200 object-contain"
          />
        </section>
      )}

      <div>
        <Link href="/" className="text-sm text-stone-700 underline">
          Kembali ke Panel Uji Spike
        </Link>
      </div>
    </main>
  );
}
