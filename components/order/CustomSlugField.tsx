"use client";

import { useId, useRef, useState } from "react";
import { AlertCircle, Check, LoaderCircle, Search, Shuffle, X } from "lucide-react";
import { giftApi } from "@/lib/api";
import {
  MAX_CUSTOM_SLUG_LENGTH,
  MIN_CUSTOM_SLUG_LENGTH,
  appendRandomSlugSuffix,
  normalizeSlugInput,
  validateCustomSlug,
} from "@/lib/slug";

export interface CustomSlugFieldProps {
  value: string;
  onChange: (next: string) => void;
  orderCode?: string;
  manageToken?: string;
  adminSig?: string;
  id?: string;
  placeholder?: string;
}

type SlugCheckState =
  | { kind: "idle" }
  | { kind: "checking"; slug: string; forValue: string }
  | { kind: "available"; slug: string; forValue: string }
  | { kind: "unavailable"; slug: string; forValue: string }
  | { kind: "error"; message: string; forValue: string };

/**
 * Input tautan kustom opsional dengan normalisasi, penambah akhiran acak, dan cek ketersediaan.
 */
export function CustomSlugField({
  value,
  onChange,
  orderCode,
  manageToken,
  adminSig,
  id,
  placeholder = "contoh: selamat-ulang-tahun-sari",
}: CustomSlugFieldProps) {
  const generatedId = useId();
  const inputId = id ?? `${generatedId}-slug-input`;
  const previewId = `${inputId}-preview`;
  const statusId = `${inputId}-status`;

  const [checkState, setCheckState] = useState<SlugCheckState>({ kind: "idle" });
  const [hasBlurred, setHasBlurred] = useState(false);
  const requestSeqRef = useRef(0);

  const trimmedValue = value.trim();
  const normalizedPreview = normalizeSlugInput(value);
  const effectiveCheckState: SlugCheckState =
    checkState.kind !== "idle" && checkState.forValue === normalizedPreview
      ? checkState
      : { kind: "idle" };
  const isChecking = effectiveCheckState.kind === "checking";

  const localBlurValidation =
    hasBlurred &&
    trimmedValue.length > 0 &&
    effectiveCheckState.kind === "idle"
      ? validateCustomSlug(normalizedPreview)
      : null;

  const hasErrorState =
    effectiveCheckState.kind === "error" ||
    effectiveCheckState.kind === "unavailable" ||
    (localBlurValidation !== null && !localBlurValidation.ok);

  const handleInputChange = (rawNext: string) => {
    requestSeqRef.current += 1;
    setCheckState({ kind: "idle" });
    onChange(rawNext);
  };

  const handleInputBlur = () => {
    setHasBlurred(true);
    if (trimmedValue.length === 0) {
      if (value.length > 0) {
        onChange("");
      }
      return;
    }
    const normalized = normalizeSlugInput(value);
    if (normalized !== value) {
      onChange(normalized);
    }
  };

  const handleAppendSuffix = () => {
    requestSeqRef.current += 1;
    setHasBlurred(true);
    setCheckState({ kind: "idle" });
    const nextSlug = appendRandomSlugSuffix(value);
    onChange(nextSlug);
  };

  const handleClear = () => {
    requestSeqRef.current += 1;
    setHasBlurred(false);
    setCheckState({ kind: "idle" });
    onChange("");
  };

  const handleCheckAvailability = async () => {
    setHasBlurred(true);
    const candidate = normalizeSlugInput(value);
    if (candidate !== value) {
      onChange(candidate);
    }

    const validation = validateCustomSlug(candidate);
    if (!validation.ok) {
      setCheckState({
        kind: "error",
        message: validation.error,
        forValue: candidate,
      });
      return;
    }

    const requestSeq = ++requestSeqRef.current;
    setCheckState({
      kind: "checking",
      slug: validation.slug,
      forValue: validation.slug,
    });

    const cleanAdminSig = adminSig?.trim() ?? "";
    const cleanToken = manageToken?.trim() ?? "";
    const response = await giftApi.checkSlugAvailability({
      slug: validation.slug,
      excludeOrderCode: orderCode,
      ...(cleanAdminSig
        ? { adminSig: cleanAdminSig }
        : cleanToken
          ? { token: cleanToken }
          : {}),
    });

    if (requestSeq !== requestSeqRef.current) {
      return;
    }

    if (!response.ok) {
      setCheckState({
        kind: "error",
        message: response.error.message,
        forValue: validation.slug,
      });
      return;
    }

    if (response.data.available) {
      setCheckState({
        kind: "available",
        slug: response.data.slug,
        forValue: validation.slug,
      });
    } else {
      setCheckState({
        kind: "unavailable",
        slug: response.data.slug,
        forValue: validation.slug,
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative flex items-center">
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(event) => handleInputChange(event.target.value)}
          onBlur={handleInputBlur}
          maxLength={MAX_CUSTOM_SLUG_LENGTH}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          aria-invalid={hasErrorState}
          aria-describedby={`${previewId} ${statusId}`}
          className={[
            "min-h-[48px] w-full rounded-xl border bg-[var(--bg)] py-3 pr-12 pl-4 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
            hasErrorState
              ? "border-[var(--primary)]"
              : "border-[var(--muted)]/70",
          ].join(" ")}
        />

        {value.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Kosongkan tautan kustom"
            className="absolute right-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div
        id={previewId}
        className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-medium text-[var(--muted)]">
            Pratinjau tautan gift
          </span>
          <span className="text-xs text-[var(--muted)]">
            {normalizedPreview.length}/{MAX_CUSTOM_SLUG_LENGTH} karakter (min.{" "}
            {MIN_CUSTOM_SLUG_LENGTH})
          </span>
        </div>
        <p className="break-all font-medium text-[var(--text)]">
          /g/{normalizedPreview || "..."}
        </p>
        {trimmedValue.length === 0 ? (
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Jika dibiarkan kosong, tautan acak yang sulit ditebak akan dibuat otomatis saat gift aktif.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={handleAppendSuffix}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <Shuffle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Tambah Akhiran Acak</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void handleCheckAvailability();
          }}
          disabled={isChecking || trimmedValue.length === 0}
          aria-busy={isChecking}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isChecking ? (
            <LoaderCircle
              className="h-4 w-4 shrink-0 motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isChecking ? "Memeriksa..." : "Cek Ketersediaan"}</span>
        </button>
      </div>

      <div id={statusId} aria-live="polite" className="min-h-[1.25rem]">
        {effectiveCheckState.kind === "checking" ? (
          <p className="text-sm text-[var(--muted)]">
            Memeriksa ketersediaan /g/{effectiveCheckState.slug}...
          </p>
        ) : null}

        {effectiveCheckState.kind === "available" ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
            <Check
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span>
              Tautan <strong>/g/{effectiveCheckState.slug}</strong> tersedia dan dapat Anda gunakan.
            </span>
          </div>
        ) : null}

        {effectiveCheckState.kind === "unavailable" ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span>
              Tautan <strong>/g/{effectiveCheckState.slug}</strong> sudah digunakan order lain. Ubah nama atau tekan Tambah Akhiran Acak.
            </span>
          </div>
        ) : null}

        {effectiveCheckState.kind === "error" ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span>{effectiveCheckState.message}</span>
          </div>
        ) : null}

        {localBlurValidation && !localBlurValidation.ok ? (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span>{localBlurValidation.error}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
