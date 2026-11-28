"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { createGasApi } from "@/lib/api";

interface LatencySample {
  index: number;
  clientMs: number;
  serverMs?: number;
  sheetReadMs?: number;
  coldStartHint?: boolean;
  ok: boolean;
  error?: string;
}

interface UploadSample {
  index: number;
  filename: string;
  sizeBytes: number;
  base64Length: number;
  clientMs: number;
  serverMs?: number;
  ok: boolean;
  fileId?: string;
  thumbnailUrl?: string;
  error?: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function generateApprox500KbJpeg(seed: number): Promise<{
  blob: Blob;
  base64: string;
}> {
  const width = 920;
  const height = 690;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D tidak tersedia di browser ini.");
  }

  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;
  let state = (seed * 2654435761 + 1013904223) >>> 0;
  for (let i = 0; i < data.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i] = (state >>> 16) & 255;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i + 1] = (state >>> 16) & 255;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    data[i + 2] = (state >>> 16) & 255;
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  // Label sederhana di sudut agar mudah dikenali saat uji Spike (e) di WhatsApp
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(24, 24, 420, 88);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(`Temu Waktu Spike #${seed}`, 44, 78);

  const targetBytes = 500_000;
  let quality = 0.85;
  let blob: Blob | null = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) break;
    if (blob.size >= 470_000 && blob.size <= 540_000) {
      break;
    }
    quality =
      blob.size < targetBytes
        ? Math.min(0.98, quality + 0.06)
        : Math.max(0.35, quality - 0.12);
  }

  if (!blob) {
    throw new Error("Gagal membuat berkas JPEG uji.");
  }

  const buffer = await blob.arrayBuffer();
  return { blob, base64: arrayBufferToBase64(buffer) };
}

export default function HomePlaceholderPage() {
  const defaultApiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
  const [apiUrl, setApiUrl] = useState(defaultApiUrl);
  const [spikeKey, setSpikeKey] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [pingOutput, setPingOutput] = useState<string>("");
  const [latencySamples, setLatencySamples] = useState<LatencySample[]>([]);
  const [uploadSamples, setUploadSamples] = useState<UploadSample[]>([]);
  const [uploadTotalMs, setUploadTotalMs] = useState<number | null>(null);
  const [cleanupOutput, setCleanupOutput] = useState<string>("");

  const api = useMemo(() => createGasApi(apiUrl), [apiUrl]);

  const uploadedFileIds = useMemo(
    () =>
      uploadSamples
        .map((s) => s.fileId)
        .filter((id): id is string => Boolean(id)),
    [uploadSamples],
  );

  async function handlePing() {
    setBusy("ping");
    setPingOutput("");
    const started = performance.now();
    const res = await api.ping();
    const clientMs = Math.round(performance.now() - started);
    setPingOutput(JSON.stringify({ clientMs, response: res }, null, 2));
    setBusy(null);
  }

  async function handleLatency(rounds: number) {
    setBusy(`latency-${rounds}`);
    const results: LatencySample[] = [];
    for (let i = 1; i <= rounds; i += 1) {
      const started = performance.now();
      const res = await api.spikeLatency();
      const clientMs = Math.round(performance.now() - started);
      if (res.ok) {
        results.push({
          index: i,
          clientMs,
          serverMs: res.data.serverMs,
          sheetReadMs: res.data.sheetReadMs,
          coldStartHint: res.data.coldStartHint,
          ok: true,
        });
      } else {
        results.push({
          index: i,
          clientMs,
          ok: false,
          error: `${res.error.code}: ${res.error.message}`,
        });
      }
      setLatencySamples([...results]);
    }
    setBusy(null);
  }

  async function handleUploadSpike(count: number) {
    setBusy(`upload-${count}`);
    setUploadSamples([]);
    setUploadTotalMs(null);
    setCleanupOutput("");

    const totalStart = performance.now();
    const results: UploadSample[] = [];

    for (let i = 1; i <= count; i += 1) {
      try {
        const { blob, base64 } = await generateApprox500KbJpeg(i);
        const filename = `spike-foto-${String(i).padStart(2, "0")}.jpg`;
        const started = performance.now();
        const res = await api.spikeUpload({
          spikeKey,
          filename,
          mime: "image/jpeg",
          dataBase64: base64,
        });
        const clientMs = Math.round(performance.now() - started);

        if (res.ok) {
          results.push({
            index: i,
            filename,
            sizeBytes: res.data.sizeBytes,
            base64Length: base64.length,
            clientMs,
            serverMs: res.data.serverMs,
            ok: true,
            fileId: res.data.fileId,
            thumbnailUrl: res.data.thumbnailUrl,
          });
        } else {
          results.push({
            index: i,
            filename,
            sizeBytes: blob.size,
            base64Length: base64.length,
            clientMs,
            ok: false,
            error: `${res.error.code}: ${res.error.message}`,
          });
        }
      } catch (err) {
        results.push({
          index: i,
          filename: `spike-foto-${String(i).padStart(2, "0")}.jpg`,
          sizeBytes: 0,
          base64Length: 0,
          clientMs: 0,
          ok: false,
          error: err instanceof Error ? err.message : "Gagal membuat gambar uji.",
        });
      }
      setUploadSamples([...results]);
    }

    setUploadTotalMs(Math.round(performance.now() - totalStart));
    setBusy(null);
  }

  async function handleCleanup() {
    setBusy("cleanup");
    setCleanupOutput("");
    const started = performance.now();
    const res = await api.spikeCleanup({
      spikeKey,
      fileIds: uploadedFileIds.length > 0 ? uploadedFileIds : undefined,
    });
    const clientMs = Math.round(performance.now() - started);
    setCleanupOutput(JSON.stringify({ clientMs, response: res }, null, 2));
    setBusy(null);
  }

  const firstUploadedId = uploadedFileIds[0];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <header className="space-y-2 border-b border-stone-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Fase 0 · Bootstrap &amp; Spike Teknis
        </p>
        <h1 className="text-2xl font-bold text-stone-900">
          Temu Waktu Gift — Panel Uji Spike
        </h1>
        <p className="text-sm text-stone-600">
          Halaman placeholder khusus verifikasi teknis Fase 0 (CORS, unggah
          berurutan, latensi, rewrite <code>_redirects</code>, dan tampilan foto
          Drive). Tidak memuat fitur bisnis Fase 1+.
        </p>
      </header>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <h2 className="text-base font-semibold">Konfigurasi Pengujian</h2>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-stone-700">
            URL Endpoint Apps Script (<code>/exec</code>) — override lokal
            browser
          </span>
          <input
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <span className="block text-xs text-stone-500">
            Nilai build <code>NEXT_PUBLIC_API_URL</code>:{" "}
            {defaultApiUrl ? "terpasang" : "belum diatur (isi manual di atas)"}.
          </span>
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-medium text-stone-700">
            Kunci Spike (<code>SPIKE_SECRET</code> di Script Properties — hanya
            di memori browser)
          </span>
          <input
            type="password"
            value={spikeKey}
            onChange={(e) => setSpikeKey(e.target.value)}
            placeholder="Diperlukan khusus untuk spike_upload & spike_cleanup"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </label>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <h2 className="text-base font-semibold">
          Spike (a) — Uji Ping &amp; CORS ke <code>/exec</code>
        </h2>
        <button
          type="button"
          disabled={busy !== null}
          onClick={handlePing}
          className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy === "ping" ? "Memanggil ping..." : "Jalankan POST ping"}
        </button>
        {pingOutput && (
          <pre className="overflow-x-auto rounded-lg bg-stone-900 p-3 text-xs text-stone-100">
            {pingOutput}
          </pre>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <h2 className="text-base font-semibold">
          Spike (c) — Latensi Dingin vs Hangat (<code>spike_latency</code>)
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleLatency(1)}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy === "latency-1" ? "Menguji..." : "Uji 1× (Dingin)"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleLatency(5)}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 disabled:opacity-50"
          >
            {busy === "latency-5" ? "Menguji 5×..." : "Uji 5× Berurutan (Hangat)"}
          </button>
        </div>
        {latencySamples.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-1 pr-2">#</th>
                  <th className="py-1 pr-2">Status</th>
                  <th className="py-1 pr-2">Client (ms)</th>
                  <th className="py-1 pr-2">Server (ms)</th>
                  <th className="py-1 pr-2">Sheet (ms)</th>
                  <th className="py-1">Cold Hint</th>
                </tr>
              </thead>
              <tbody>
                {latencySamples.map((s) => (
                  <tr key={s.index} className="border-b border-stone-100">
                    <td className="py-1 pr-2">{s.index}</td>
                    <td className="py-1 pr-2">
                      {s.ok ? "OK" : `Gagal (${s.error})`}
                    </td>
                    <td className="py-1 pr-2">{s.clientMs}</td>
                    <td className="py-1 pr-2">{s.serverMs ?? "-"}</td>
                    <td className="py-1 pr-2">{s.sheetReadMs ?? "-"}</td>
                    <td className="py-1">
                      {s.coldStartHint === undefined
                        ? "-"
                        : s.coldStartHint
                          ? "Dingin"
                          : "Hangat"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
        <h2 className="text-base font-semibold">
          Spike (b) — Unggah Foto ~500 KB × 12 Berurutan (
          <code>spike_upload</code>)
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleUploadSpike(1)}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 disabled:opacity-50"
          >
            {busy === "upload-1" ? "Mengunggah..." : "Uji 1 Foto (~500 KB)"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleUploadSpike(12)}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy === "upload-12"
              ? `Mengunggah (${uploadSamples.length}/12)...`
              : "Uji 12 Foto Berurutan (~500 KB)"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleCleanup}
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-50"
          >
            {busy === "cleanup" ? "Menghapus..." : "Hapus File Spike"}
          </button>
        </div>

        {uploadTotalMs !== null && (
          <p className="text-sm font-medium text-stone-800">
            Selesai: {uploadSamples.filter((s) => s.ok).length}/
            {uploadSamples.length} berhasil · Total waktu:{" "}
            {(uploadTotalMs / 1000).toFixed(2)} detik ({uploadTotalMs} ms)
          </p>
        )}

        {firstUploadedId && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm space-y-1">
            <p className="font-medium text-emerald-900">
              Tautan siap untuk Spike (e) — Uji WhatsApp in-app browser:
            </p>
            <Link
              href={`/g/uji-spike-123/?img=${encodeURIComponent(firstUploadedId)}`}
              className="break-all text-emerald-700 underline"
            >
              /g/uji-spike-123/?img={firstUploadedId}
            </Link>
          </div>
        )}

        {uploadSamples.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500">
                  <th className="py-1 pr-2">#</th>
                  <th className="py-1 pr-2">Status</th>
                  <th className="py-1 pr-2">Ukuran (KB)</th>
                  <th className="py-1 pr-2">Base64 (char)</th>
                  <th className="py-1 pr-2">Client (ms)</th>
                  <th className="py-1">Server (ms)</th>
                </tr>
              </thead>
              <tbody>
                {uploadSamples.map((s) => (
                  <tr key={s.index} className="border-b border-stone-100">
                    <td className="py-1 pr-2">{s.index}</td>
                    <td className="py-1 pr-2">
                      {s.ok ? "OK" : `Gagal (${s.error})`}
                    </td>
                    <td className="py-1 pr-2">
                      {(s.sizeBytes / 1024).toFixed(1)}
                    </td>
                    <td className="py-1 pr-2">{s.base64Length}</td>
                    <td className="py-1 pr-2">{s.clientMs}</td>
                    <td className="py-1">{s.serverMs ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {cleanupOutput && (
          <pre className="overflow-x-auto rounded-lg bg-stone-900 p-3 text-xs text-stone-100">
            {cleanupOutput}
          </pre>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-2">
        <h2 className="text-base font-semibold">
          Spike (d) — Uji Rewrite <code>_redirects</code> &amp;{" "}
          <code>trailingSlash</code>
        </h2>
        <p className="text-sm text-stone-600">
          Buka tautan berikut langsung (atau lakukan muat ulang penuh) pada
          domain preview Cloudflare Pages:
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <a
            href="/g/uji-spike-123"
            className="text-stone-900 underline underline-offset-4"
          >
            /g/uji-spike-123 (tanpa slash)
          </a>
          <a
            href="/g/uji-spike-123/"
            className="text-stone-900 underline underline-offset-4"
          >
            /g/uji-spike-123/ (dengan slash)
          </a>
        </div>
      </section>
    </main>
  );
}
