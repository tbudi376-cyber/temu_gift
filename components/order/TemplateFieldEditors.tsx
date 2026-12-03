"use client";

import {
  Check,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { OrderPhotoItem } from "@/components/order/PhotoUploader";
import { createEmptyTimelineItem } from "@/lib/template-form-adapter";
import {
  MAX_ANNIVERSARY_TIMELINE_ITEMS,
  MIN_ANNIVERSARY_TIMELINE_ITEMS,
  type AnniversaryTimelineItem,
} from "@/templates/anniversary/schema";
import {
  GREETING_OCCASIONS,
  OCCASION_META,
  type GreetingOccasion,
} from "@/templates/greeting-lite/schema";
import { MAX_LETTER_TOTAL_CHARS } from "@/templates/shared-schema";

const MAX_TIMELINE_DATE_CHARS = 30;
const MAX_TIMELINE_TITLE_CHARS = 50;
const MAX_TIMELINE_TEXT_CHARS = 260;

const MAX_INTERACTIVE_QUESTION_CHARS = 100;
const MAX_INTERACTIVE_YES_LABEL_CHARS = 24;
const MAX_INTERACTIVE_NO_LABEL_CHARS = 24;
const MAX_INTERACTIVE_AFTER_YES_CHARS = 120;

const OCCASION_TONE_NOTES: Readonly<Record<GreetingOccasion, string>> = {
  ulang_tahun: "Ceria — dengan konfeti perayaan",
  anniversary: "Hangat merayakan — dengan konfeti lembut",
  terima_kasih: "Terima kasih — hangat, tanpa konfeti",
  selamat: "Pencapaian — dengan konfeti perayaan",
  maaf: "Maaf — tenang, tanpa konfeti",
  semangat: "Dukungan — hangat, dengan konfeti penyemangat",
  custom: "Bebas — hangat, tanpa konfeti",
};

function ToggleSwitchButton({
  checked,
  ariaLabel,
  activeText,
  inactiveText,
  onToggle,
}: {
  checked: boolean;
  ariaLabel: string;
  activeText: string;
  inactiveText: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={[
        "inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
        checked
          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
          : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
          checked
            ? "border-[var(--on-primary)]/40 bg-[var(--on-primary)]/25"
            : "border-[var(--muted)]/70 bg-[var(--bg)]",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block h-3.5 w-3.5 rounded-full transition-transform motion-reduce:transition-none",
            checked
              ? "translate-x-[18px] bg-[var(--on-primary)]"
              : "translate-x-0.5 bg-[var(--muted)]",
          ].join(" ")}
        />
      </span>
      <span>{checked ? activeText : inactiveText}</span>
    </button>
  );
}

export interface TimelineEditorProps {
  fieldId: string;
  label: string;
  helperText?: string;
  items: AnniversaryTimelineItem[];
  photos: OrderPhotoItem[];
  photoUrls: Record<string, string>;
  onChange: (nextItems: AnniversaryTimelineItem[]) => void;
}

/**
 * Editor 3–8 momen linimasa template `anniversary` beserta pemilih foto opsional.
 */
export function TimelineEditor({
  fieldId,
  label,
  helperText,
  items,
  photos,
  photoUrls,
  onChange,
}: TimelineEditorProps) {
  const updateItem = (
    idx: number,
    patch: Partial<AnniversaryTimelineItem>,
  ) => {
    onChange(
      items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  return (
    <fieldset className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <legend className="text-sm font-semibold text-[var(--text)]">
          {label}
          <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
            *
          </span>
        </legend>
        <span className="text-xs font-medium text-[var(--muted)]">
          {items.length}/{MAX_ANNIVERSARY_TIMELINE_ITEMS} momen (min{" "}
          {MIN_ANNIVERSARY_TIMELINE_ITEMS})
        </span>
      </div>

      {helperText ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          {helperText}
        </p>
      ) : null}

      <div className="space-y-4">
        {items.map((item, idx) => {
          const dateId = `${fieldId}-item-${idx}-date`;
          const titleId = `${fieldId}-item-${idx}-title`;
          const textId = `${fieldId}-item-${idx}-text`;

          return (
            <div
              key={idx}
              className="space-y-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text)]">
                  Momen {idx + 1} dari {items.length}
                </span>
                <button
                  type="button"
                  disabled={items.length <= MIN_ANNIVERSARY_TIMELINE_ITEMS}
                  onClick={() => {
                    onChange(items.filter((_, i) => i !== idx));
                  }}
                  aria-label={`Hapus momen linimasa ke-${idx + 1}`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus Momen</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={dateId}
                      className="text-xs font-medium text-[var(--muted)]"
                    >
                      Tanggal / Penanda Waktu (Opsional)
                    </label>
                    <span className="text-xs text-[var(--muted)]">
                      {item.date.length}/{MAX_TIMELINE_DATE_CHARS}
                    </span>
                  </div>
                  <input
                    id={dateId}
                    type="text"
                    value={item.date}
                    onChange={(event) =>
                      updateItem(idx, { date: event.target.value })
                    }
                    maxLength={MAX_TIMELINE_DATE_CHARS}
                    placeholder="Contoh: 12 Mei 2024"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={titleId}
                      className="text-xs font-medium text-[var(--muted)]"
                    >
                      Judul Momen
                      <span
                        className="ml-1 text-[var(--primary)]"
                        aria-hidden="true"
                      >
                        *
                      </span>
                    </label>
                    <span className="text-xs text-[var(--muted)]">
                      {item.title.length}/{MAX_TIMELINE_TITLE_CHARS}
                    </span>
                  </div>
                  <input
                    id={titleId}
                    type="text"
                    value={item.title}
                    onChange={(event) =>
                      updateItem(idx, { title: event.target.value })
                    }
                    maxLength={MAX_TIMELINE_TITLE_CHARS}
                    required
                    placeholder="Contoh: Kopi Sore Pertama"
                    className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2.5 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={textId}
                    className="text-xs font-medium text-[var(--muted)]"
                  >
                    Cerita Singkat Momen
                    <span
                      className="ml-1 text-[var(--primary)]"
                      aria-hidden="true"
                    >
                      *
                    </span>
                  </label>
                  <span className="text-xs text-[var(--muted)]">
                    {item.text.length}/{MAX_TIMELINE_TEXT_CHARS}
                  </span>
                </div>
                <textarea
                  id={textId}
                  rows={3}
                  value={item.text}
                  onChange={(event) =>
                    updateItem(idx, { text: event.target.value })
                  }
                  maxLength={MAX_TIMELINE_TEXT_CHARS}
                  required
                  placeholder="Ceritakan kenangan singkat pada momen ini..."
                  className="min-h-[96px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--muted)]">
                  Foto Pendukung Momen (Opsional)
                </p>
                {photos.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--muted)]">
                    Tanpa foto. Unggah foto di langkah Galeri Foto bila ingin menautkan foto ke momen ini.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => updateItem(idx, { photoIndex: null })}
                      aria-pressed={item.photoIndex === null}
                      className={[
                        "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                        item.photoIndex === null
                          ? "border-2 border-[var(--primary)] bg-[var(--surface)] text-[var(--text)]"
                          : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)] hover:text-[var(--text)]",
                      ].join(" ")}
                    >
                      {item.photoIndex === null ? (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--primary)]"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>Tanpa foto</span>
                    </button>

                    {photos.map((photo, photoIdx) => {
                      const isSelected = item.photoIndex === photoIdx;
                      const thumbUrl = photoUrls[photo.assetId];
                      return (
                        <button
                          key={photo.assetId}
                          type="button"
                          onClick={() =>
                            updateItem(idx, { photoIndex: photoIdx })
                          }
                          aria-pressed={isSelected}
                          aria-label={`Pilih foto ${photoIdx + 1} untuk momen ${idx + 1}`}
                          className={[
                            "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                            isSelected
                              ? "border-2 border-[var(--primary)] bg-[var(--surface)] text-[var(--text)]"
                              : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                          ].join(" ")}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                            {thumbUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumbUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon
                                className="h-4 w-4 text-[var(--muted)]"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span>Foto {photoIdx + 1}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {items.length < MAX_ANNIVERSARY_TIMELINE_ITEMS ? (
        <button
          type="button"
          onClick={() => onChange([...items, createEmptyTimelineItem()])}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Tambah Momen ({items.length}/{MAX_ANNIVERSARY_TIMELINE_ITEMS})
          </span>
        </button>
      ) : null}
    </fieldset>
  );
}

export interface GalleryToggleFieldProps {
  label: string;
  helperText?: string;
  gallery: { enabled: boolean; captionsFromPhotos: boolean };
  photoCount: number;
  onChange: (next: { enabled: boolean; captionsFromPhotos: boolean }) => void;
}

/**
 * Pengaturan tampilan galeri foto penuh & keterangan foto pada template `anniversary`.
 */
export function GalleryToggleField({
  label,
  helperText,
  gallery,
  photoCount,
  onChange,
}: GalleryToggleFieldProps) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-[var(--text)]">{label}</p>
          {helperText ? (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {helperText}
            </p>
          ) : null}
        </div>

        <ToggleSwitchButton
          checked={gallery.enabled}
          ariaLabel="Tampilkan bagian galeri foto"
          activeText="Galeri Aktif"
          inactiveText="Aktifkan Galeri"
          onToggle={() =>
            onChange({
              ...gallery,
              enabled: !gallery.enabled,
            })
          }
        />
      </div>

      {gallery.enabled ? (
        <div className="space-y-3 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-medium text-[var(--text)]">
                Tampilkan Keterangan Foto
              </p>
              <p className="text-xs text-[var(--muted)]">
                Menampilkan keterangan singkat di bawah kartu foto dan pratinjau lightbox.
              </p>
            </div>

            <ToggleSwitchButton
              checked={gallery.captionsFromPhotos}
              ariaLabel="Tampilkan keterangan foto pada galeri"
              activeText="Keterangan Aktif"
              inactiveText="Tanpa Keterangan"
              onToggle={() =>
                onChange({
                  ...gallery,
                  captionsFromPhotos: !gallery.captionsFromPhotos,
                })
              }
            />
          </div>

          {photoCount === 0 ? (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              Bagian galeri baru akan tampil di halaman gift setelah minimal 1 foto diunggah.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          Bagian galeri penuh dimatikan. Foto yang diunggah tetap dapat dipakai pada momen linimasa.
        </p>
      )}
    </div>
  );
}

export interface LetterTextEditorProps {
  fieldId: string;
  label: string;
  helperText?: string;
  letter: { enabled: boolean; text: string };
  onChange: (next: { enabled: boolean; text: string }) => void;
}

/**
 * Editor surat teks tunggal (maks 1.500 karakter) untuk template `anniversary`.
 */
export function LetterTextEditor({
  fieldId,
  label,
  helperText,
  letter,
  onChange,
}: LetterTextEditorProps) {
  const textareaId = `${fieldId}-text`;
  const isOverLimit = letter.text.length > MAX_LETTER_TOTAL_CHARS;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-[var(--text)]">{label}</p>
          {helperText ? (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {helperText}
            </p>
          ) : null}
        </div>

        <ToggleSwitchButton
          checked={letter.enabled}
          ariaLabel="Tampilkan bagian surat"
          activeText="Surat Aktif"
          inactiveText="Aktifkan Surat"
          onToggle={() =>
            onChange({
              ...letter,
              enabled: !letter.enabled,
            })
          }
        />
      </div>

      {!letter.enabled ? (
        <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
          Bagian surat sedang dimatikan dan tidak akan tampil pada gift.
        </p>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={textareaId}
              className="text-sm font-medium text-[var(--text)]"
            >
              Isi Surat Pribadi
              <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                *
              </span>
            </label>
            <span
              className={[
                "text-xs font-medium",
                isOverLimit ? "text-[var(--primary)]" : "text-[var(--muted)]",
              ].join(" ")}
            >
              {letter.text.length}/{MAX_LETTER_TOTAL_CHARS}
            </span>
          </div>

          <textarea
            id={textareaId}
            rows={6}
            value={letter.text}
            onChange={(event) =>
              onChange({
                ...letter,
                text: event.target.value,
              })
            }
            maxLength={MAX_LETTER_TOTAL_CHARS}
            required
            placeholder="Tuliskan pesan hangat atau surat pribadi untuk penerima..."
            className="min-h-[140px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          />
        </div>
      )}
    </div>
  );
}

export interface InteractiveEditorProps {
  fieldId: string;
  label: string;
  helperText?: string;
  interactive: {
    enabled: boolean;
    question: string;
    yesLabel: string;
    noLabel: string;
    afterYes: string;
  };
  onChange: (next: {
    enabled: boolean;
    question: string;
    yesLabel: string;
    noLabel: string;
    afterYes: string;
  }) => void;
}

/**
 * Editor pertanyaan interaktif (tombol Ya & tombol Tidak penghindar) untuk template `anniversary`.
 * Menegakkan batas panjang persis per sub-field (100, 24, 24, 120).
 */
export function InteractiveEditor({
  fieldId,
  label,
  helperText,
  interactive,
  onChange,
}: InteractiveEditorProps) {
  const questionId = `${fieldId}-question`;
  const yesId = `${fieldId}-yes`;
  const noId = `${fieldId}-no`;
  const afterYesId = `${fieldId}-after-yes`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-[var(--text)]">{label}</p>
          {helperText ? (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {helperText}
            </p>
          ) : null}
        </div>

        <ToggleSwitchButton
          checked={interactive.enabled}
          ariaLabel="Tampilkan pertanyaan interaktif"
          activeText="Interaktif Aktif"
          inactiveText="Aktifkan Interaktif"
          onToggle={() => {
            const nextEnabled = !interactive.enabled;
            onChange({
              ...interactive,
              enabled: nextEnabled,
              yesLabel:
                nextEnabled && interactive.yesLabel.trim().length === 0
                  ? "Mau banget!"
                  : interactive.yesLabel,
              noLabel:
                nextEnabled && interactive.noLabel.trim().length === 0
                  ? "Nanti dulu"
                  : interactive.noLabel,
            });
          }}
        />
      </div>

      {!interactive.enabled ? (
        <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]">
          Bagian pertanyaan interaktif dan pesan respons setelah jawaban positif dimatikan dan tidak akan tampil pada gift.
        </p>
      ) : (
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={questionId}
                className="text-sm font-medium text-[var(--text)]"
              >
                Pertanyaan Utama
                <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                  *
                </span>
              </label>
              <span className="text-xs text-[var(--muted)]">
                {interactive.question.length}/{MAX_INTERACTIVE_QUESTION_CHARS}
              </span>
            </div>
            <input
              id={questionId}
              type="text"
              value={interactive.question}
              onChange={(event) =>
                onChange({ ...interactive, question: event.target.value })
              }
              maxLength={MAX_INTERACTIVE_QUESTION_CHARS}
              required
              placeholder="Contoh: Akhir pekan ini mau merayakan dua tahun kita?"
              className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={yesId}
                  className="text-sm font-medium text-[var(--text)]"
                >
                  Label Tombol Ya
                  <span
                    className="ml-1 text-[var(--primary)]"
                    aria-hidden="true"
                  >
                    *
                  </span>
                </label>
                <span className="text-xs text-[var(--muted)]">
                  {interactive.yesLabel.length}/{MAX_INTERACTIVE_YES_LABEL_CHARS}
                </span>
              </div>
              <input
                id={yesId}
                type="text"
                value={interactive.yesLabel}
                onChange={(event) =>
                  onChange({ ...interactive, yesLabel: event.target.value })
                }
                maxLength={MAX_INTERACTIVE_YES_LABEL_CHARS}
                required
                placeholder="Mau banget!"
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={noId}
                  className="text-sm font-medium text-[var(--text)]"
                >
                  Label Tombol Tidak
                  <span
                    className="ml-1 text-[var(--primary)]"
                    aria-hidden="true"
                  >
                    *
                  </span>
                </label>
                <span className="text-xs text-[var(--muted)]">
                  {interactive.noLabel.length}/{MAX_INTERACTIVE_NO_LABEL_CHARS}
                </span>
              </div>
              <input
                id={noId}
                type="text"
                value={interactive.noLabel}
                onChange={(event) =>
                  onChange({ ...interactive, noLabel: event.target.value })
                }
                maxLength={MAX_INTERACTIVE_NO_LABEL_CHARS}
                required
                placeholder="Nanti dulu"
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={afterYesId}
                className="text-sm font-medium text-[var(--text)]"
              >
                Pesan Respons Setelah Jawaban Positif
                <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
                  *
                </span>
              </label>
              <span className="text-xs text-[var(--muted)]">
                {interactive.afterYes.length}/{MAX_INTERACTIVE_AFTER_YES_CHARS}
              </span>
            </div>
            <textarea
              id={afterYesId}
              rows={2}
              value={interactive.afterYes}
              onChange={(event) =>
                onChange({ ...interactive, afterYes: event.target.value })
              }
              maxLength={MAX_INTERACTIVE_AFTER_YES_CHARS}
              required
              placeholder="Contoh: Asyik! Aku tunggu di kedai kopi jam empat sore nanti, ya."
              className="min-h-[84px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-3 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            />
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[var(--muted)]">
              <Sparkles
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span>
                Pesan respons ini otomatis tampil tepat setelah penerima mengetuk tombol jawaban positif sebelum menuju bagian penutup.
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export interface OccasionPickerFieldProps {
  label: string;
  helperText?: string;
  value: GreetingOccasion;
  onChange: (next: GreetingOccasion) => void;
}

/**
 * Pemilih 7 jenis momen ucapan template `greeting-lite` beserta catatan suasana & efek penutup.
 */
export function OccasionPickerField({
  label,
  helperText,
  value,
  onChange,
}: OccasionPickerFieldProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-[var(--text)]">
        {label}
        <span className="ml-1 text-[var(--primary)]" aria-hidden="true">
          *
        </span>
      </legend>

      {helperText ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          {helperText}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {GREETING_OCCASIONS.map((occasionId) => {
          const meta = OCCASION_META[occasionId];
          const isSelected = value === occasionId;
          return (
            <button
              key={occasionId}
              type="button"
              onClick={() => onChange(occasionId)}
              aria-pressed={isSelected}
              className={[
                "flex min-h-[44px] flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                isSelected
                  ? "border-2 border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                  : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
              ].join(" ")}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text)]">
                  {meta.label}
                </span>
                <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs font-medium text-[var(--muted)]">
                  {meta.badge}
                </span>
              </div>
              <p className="text-xs text-[var(--muted)]">
                {OCCASION_TONE_NOTES[occasionId]}
              </p>
              <p className="text-xs text-[var(--muted)]">
                Judul bawaan: &ldquo;{meta.defaultTitle}&rdquo;
              </p>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export interface PhotosToggleFieldProps {
  label: string;
  helperText?: string;
  value: { enabled: boolean };
  photoCount: number;
  onChange: (next: { enabled: boolean }) => void;
}

/**
 * Sakelar tampilkan galeri foto opsional (maks 4 foto) pada template `greeting-lite`.
 */
export function PhotosToggleField({
  label,
  helperText,
  value,
  photoCount,
  onChange,
}: PhotosToggleFieldProps) {
  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-[var(--text)]">
            {label} <span className="text-xs font-normal text-[var(--muted)]">(maks 4 foto)</span>
          </p>
          {helperText ? (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {helperText}
            </p>
          ) : null}
        </div>

        <ToggleSwitchButton
          checked={value.enabled}
          ariaLabel="Tampilkan bagian foto"
          activeText="Galeri Aktif"
          inactiveText="Tampilkan Foto"
          onToggle={() => onChange({ enabled: !value.enabled })}
        />
      </div>

      {value.enabled && photoCount === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          Unggah 1–4 foto di bawah agar bagian galeri foto ikut tampil setelah pesan utama.
        </p>
      ) : null}

      {!value.enabled ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          Bagian foto dimatikan sehingga ucapan langsung berlanjut dari pesan utama ke penutup.
        </p>
      ) : null}
    </div>
  );
}
