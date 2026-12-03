"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  ImagePlus,
  LoaderCircle,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { giftApi } from "@/lib/api";
import { compressImageForUpload } from "@/lib/image";

export interface OrderPhotoItem {
  assetId: string;
  caption: string;
}

export interface PhotoUploaderProps {
  photos: OrderPhotoItem[];
  photoUrls: Record<string, string>;
  polaroidPhotoIndex: number;
  enablePolaroidSelection?: boolean;
  maxPhotos: number;
  orderCode: string;
  manageToken?: string;
  adminSig?: string;
  onPhotosChange: (
    nextPhotos: OrderPhotoItem[],
    nextPhotoUrls: Record<string, string>,
    deletedIndex?: number,
  ) => void;
  onPolaroidIndexChange: (index: number) => void;
  onBusyChange?: (busy: boolean) => void;
}

type QueueItemStatus = "waiting" | "compressing" | "uploading" | "error";

interface UploadQueueItem {
  localId: string;
  file: File;
  filename: string;
  status: QueueItemStatus;
  errorMessage?: string;
}

const MAX_CAPTION_LENGTH = 80;

const QUEUE_STATUS_LABEL: Record<QueueItemStatus, string> = {
  waiting: "Menunggu",
  compressing: "Mengompres...",
  uploading: "Mengunggah...",
  error: "Gagal",
};

function revokeObjectUrlSafely(url: string | undefined): void {
  if (
    url &&
    url.startsWith("blob:") &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Abaikan error revoke pada lingkungan non-browser
    }
  }
}

function createObjectUrlSafely(file: File): string {
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    try {
      return URL.createObjectURL(file);
    } catch {
      return "";
    }
  }
  return "";
}

/**
 * Pengunggah banyak foto berurutan (kompresi klien -> unggah satu per satu ke Drive),
 * dilengkapi antrean progres, tombol ulangi/batal, caption, pemilih polaroid, dan hapus foto.
 */
export function PhotoUploader({
  photos,
  photoUrls,
  polaroidPhotoIndex,
  enablePolaroidSelection = true,
  maxPhotos,
  orderCode,
  manageToken = "",
  adminSig = "",
  onPhotosChange,
  onPolaroidIndexChange,
  onBusyChange,
}: PhotoUploaderProps) {
  const baseId = useId();
  const fileInputId = `${baseId}-file-input`;
  const statusRegionId = `${baseId}-status`;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queueRef = useRef<UploadQueueItem[]>([]);
  const isProcessingRef = useRef(false);
  const isMountedRef = useRef(true);
  const queueCounterRef = useRef(0);

  const latestPhotosRef = useRef(photos);
  const latestPhotoUrlsRef = useRef(photoUrls);
  const polaroidIndexRef = useRef(polaroidPhotoIndex);
  const maxPhotosRef = useRef(maxPhotos);
  const orderCodeRef = useRef(orderCode);
  const manageTokenRef = useRef(manageToken);
  const adminSigRef = useRef(adminSig);
  const onPhotosChangeRef = useRef(onPhotosChange);
  const onPolaroidIndexChangeRef = useRef(onPolaroidIndexChange);
  const onBusyChangeRef = useRef(onBusyChange);
  const localPreviewUrlsRef = useRef<Record<string, string>>({});

  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [localPreviewUrls, setLocalPreviewUrls] = useState<
    Record<string, string>
  >({});
  const [failedRemoteAssets, setFailedRemoteAssets] = useState<
    Record<string, boolean>
  >({});
  const [failedFallbackAssets, setFailedFallbackAssets] = useState<
    Record<string, boolean>
  >({});
  const [deletingAssetIds, setDeletingAssetIds] = useState<
    Record<string, boolean>
  >({});
  const [deleteErrors, setDeleteErrors] = useState<Record<string, string>>({});
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  useEffect(() => {
    latestPhotosRef.current = photos;
    latestPhotoUrlsRef.current = photoUrls;
    polaroidIndexRef.current = polaroidPhotoIndex;
    maxPhotosRef.current = maxPhotos;
    orderCodeRef.current = orderCode;
    manageTokenRef.current = manageToken;
    adminSigRef.current = adminSig;
    onPhotosChangeRef.current = onPhotosChange;
    onPolaroidIndexChangeRef.current = onPolaroidIndexChange;
    onBusyChangeRef.current = onBusyChange;
  }, [
    photos,
    photoUrls,
    polaroidPhotoIndex,
    maxPhotos,
    orderCode,
    manageToken,
    adminSig,
    onPhotosChange,
    onPolaroidIndexChange,
    onBusyChange,
  ]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      Object.values(localPreviewUrlsRef.current).forEach(revokeObjectUrlSafely);
      onBusyChangeRef.current?.(false);
    };
  }, []);

  const activeQueueCount = queue.filter(
    (item) =>
      item.status === "waiting" ||
      item.status === "compressing" ||
      item.status === "uploading",
  ).length;
  const deletingCount = Object.keys(deletingAssetIds).length;
  const isBusy = activeQueueCount > 0 || deletingCount > 0;
  const remainingSlots = Math.max(
    0,
    maxPhotos - (photos.length + activeQueueCount),
  );

  useEffect(() => {
    onBusyChangeRef.current?.(isBusy);
  }, [isBusy]);

  const updateQueue = (
    updater: (prev: UploadQueueItem[]) => UploadQueueItem[],
  ) => {
    const next = updater(queueRef.current);
    queueRef.current = next;
    if (isMountedRef.current) {
      setQueue(next);
    }
  };

  const processQueue = async () => {
    if (isProcessingRef.current) {
      return;
    }
    isProcessingRef.current = true;

    try {
      while (isMountedRef.current) {
        const nextItem = queueRef.current.find(
          (item) => item.status === "waiting",
        );
        if (!nextItem) {
          break;
        }

        const currentOrderCode = orderCodeRef.current.trim();
        const currentToken = manageTokenRef.current.trim();
        const currentAdminSig = adminSigRef.current.trim();
        if (!currentOrderCode || (!currentToken && !currentAdminSig)) {
          updateQueue((prev) =>
            prev.map((item) =>
              item.localId === nextItem.localId
                ? {
                    ...item,
                    status: "error",
                    errorMessage: "Draf order belum siap untuk unggah foto.",
                  }
                : item,
            ),
          );
          continue;
        }

        if (latestPhotosRef.current.length >= maxPhotosRef.current) {
          updateQueue((prev) =>
            prev.map((item) =>
              item.localId === nextItem.localId
                ? {
                    ...item,
                    status: "error",
                    errorMessage: `Batas maksimal ${maxPhotosRef.current} foto sudah tercapai.`,
                  }
                : item,
            ),
          );
          continue;
        }

        updateQueue((prev) =>
          prev.map((item) =>
            item.localId === nextItem.localId
              ? { ...item, status: "compressing", errorMessage: undefined }
              : item,
          ),
        );

        let compressed: Awaited<ReturnType<typeof compressImageForUpload>>;
        try {
          compressed = await compressImageForUpload(nextItem.file, "photo");
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Gagal memproses foto sebelum diunggah.";
          updateQueue((prev) =>
            prev.map((item) =>
              item.localId === nextItem.localId
                ? { ...item, status: "error", errorMessage: message }
                : item,
            ),
          );
          continue;
        }

        if (!isMountedRef.current) {
          break;
        }

        updateQueue((prev) =>
          prev.map((item) =>
            item.localId === nextItem.localId
              ? { ...item, status: "uploading", errorMessage: undefined }
              : item,
          ),
        );

        const uploadResult = await giftApi.uploadPhoto({
          orderCode: currentOrderCode,
          ...(currentAdminSig
            ? { adminSig: currentAdminSig }
            : { token: currentToken }),
          filename: compressed.filename,
          mime: compressed.mime,
          dataBase64: compressed.dataBase64,
        });

        if (!isMountedRef.current) {
          break;
        }

        if (!uploadResult.ok) {
          updateQueue((prev) =>
            prev.map((item) =>
              item.localId === nextItem.localId
                ? {
                    ...item,
                    status: "error",
                    errorMessage: uploadResult.error.message,
                  }
                : item,
            ),
          );
          continue;
        }

        const assetId = uploadResult.data.asset.assetId;
        const objectUrl = createObjectUrlSafely(nextItem.file);
        if (objectUrl) {
          localPreviewUrlsRef.current = {
            ...localPreviewUrlsRef.current,
            [assetId]: objectUrl,
          };
          setLocalPreviewUrls((prev) => ({ ...prev, [assetId]: objectUrl }));
        }

        const nextPhotos = [
          ...latestPhotosRef.current,
          { assetId, caption: "" },
        ];
        const nextPhotoUrls = {
          ...latestPhotoUrlsRef.current,
          [assetId]: uploadResult.data.photoUrl || objectUrl,
        };

        latestPhotosRef.current = nextPhotos;
        latestPhotoUrlsRef.current = nextPhotoUrls;
        onPhotosChangeRef.current(nextPhotos, nextPhotoUrls);

        updateQueue((prev) =>
          prev.filter((item) => item.localId !== nextItem.localId),
        );
        setNoticeMessage(`Foto ${nextItem.filename} berhasil diunggah.`);
      }
    } finally {
      isProcessingRef.current = false;
    }
  };

  const handleFilesSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const selectedFiles = Array.from(fileList);
    event.target.value = "";

    const currentActiveCount = queueRef.current.filter(
      (item) =>
        item.status === "waiting" ||
        item.status === "compressing" ||
        item.status === "uploading",
    ).length;
    const availableSlots = Math.max(
      0,
      maxPhotosRef.current -
        (latestPhotosRef.current.length + currentActiveCount),
    );

    if (availableSlots === 0) {
      setNoticeMessage(
        `Batas maksimal ${maxPhotosRef.current} foto sudah tercapai. Hapus foto yang ada bila ingin mengganti.`,
      );
      return;
    }

    const acceptedFiles = selectedFiles.slice(0, availableSlots);
    const skippedCount = selectedFiles.length - acceptedFiles.length;

    const newItems: UploadQueueItem[] = acceptedFiles.map((file) => {
      queueCounterRef.current += 1;
      return {
        localId: `q-${queueCounterRef.current}`,
        file,
        filename: file.name || `foto-${queueCounterRef.current}.jpg`,
        status: "waiting",
      };
    });

    if (skippedCount > 0) {
      setNoticeMessage(
        `Maksimal ${maxPhotosRef.current} foto per gift. ${skippedCount} foto tambahan tidak dimasukkan ke antrean.`,
      );
    } else {
      setNoticeMessage(null);
    }

    updateQueue((prev) => [...prev, ...newItems]);
    void processQueue();
  };

  const handleRetryQueueItem = (localId: string) => {
    setNoticeMessage(null);
    updateQueue((prev) =>
      prev.map((item) =>
        item.localId === localId
          ? { ...item, status: "waiting", errorMessage: undefined }
          : item,
      ),
    );
    void processQueue();
  };

  const handleCancelQueueItem = (localId: string) => {
    updateQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleCaptionChange = (assetId: string, nextCaption: string) => {
    const trimmedMax = nextCaption.slice(0, MAX_CAPTION_LENGTH);
    const nextPhotos = latestPhotosRef.current.map((photo) =>
      photo.assetId === assetId ? { ...photo, caption: trimmedMax } : photo,
    );
    latestPhotosRef.current = nextPhotos;
    onPhotosChangeRef.current(nextPhotos, latestPhotoUrlsRef.current);
  };

  const handleDeletePhoto = async (assetId: string) => {
    if (deletingAssetIds[assetId]) {
      return;
    }

    setDeleteErrors((prev) => {
      const next = { ...prev };
      delete next[assetId];
      return next;
    });
    setDeletingAssetIds((prev) => ({ ...prev, [assetId]: true }));

    try {
      const currentToken = manageTokenRef.current.trim();
      const currentAdminSig = adminSigRef.current.trim();
      const result = await giftApi.deletePhoto({
        orderCode: orderCodeRef.current,
        ...(currentAdminSig
          ? { adminSig: currentAdminSig }
          : { token: currentToken }),
        assetId,
      });

      if (!isMountedRef.current) {
        return;
      }

      if (!result.ok) {
        setDeleteErrors((prev) => ({
          ...prev,
          [assetId]: result.error.message,
        }));
        return;
      }

      const prevFallback = localPreviewUrlsRef.current[assetId];
      revokeObjectUrlSafely(prevFallback);
      if (assetId in localPreviewUrlsRef.current) {
        const nextLocal = { ...localPreviewUrlsRef.current };
        delete nextLocal[assetId];
        localPreviewUrlsRef.current = nextLocal;
      }
      setLocalPreviewUrls((prev) => {
        if (!(assetId in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[assetId];
        return next;
      });

      const actualDeletedIndex = latestPhotosRef.current.findIndex(
        (photo) => photo.assetId === assetId,
      );
      if (actualDeletedIndex === -1) {
        return;
      }

      const nextPhotos = latestPhotosRef.current.filter(
        (photo) => photo.assetId !== assetId,
      );
      const nextPhotoUrls = { ...latestPhotoUrlsRef.current };
      delete nextPhotoUrls[assetId];

      latestPhotosRef.current = nextPhotos;
      latestPhotoUrlsRef.current = nextPhotoUrls;
      onPhotosChangeRef.current(nextPhotos, nextPhotoUrls, actualDeletedIndex);

      if (enablePolaroidSelection) {
        const currentPolaroid = polaroidIndexRef.current;
        let nextPolaroid = currentPolaroid;
        if (nextPhotos.length === 0 || actualDeletedIndex === currentPolaroid) {
          nextPolaroid = 0;
        } else if (actualDeletedIndex < currentPolaroid) {
          nextPolaroid = currentPolaroid - 1;
        } else if (currentPolaroid >= nextPhotos.length) {
          nextPolaroid = 0;
        }

        if (nextPolaroid !== currentPolaroid) {
          polaroidIndexRef.current = nextPolaroid;
          onPolaroidIndexChangeRef.current(nextPolaroid);
        }
      }

      setNoticeMessage("Foto berhasil dihapus dari galeri.");
    } finally {
      if (isMountedRef.current) {
        setDeletingAssetIds((prev) => {
          const next = { ...prev };
          delete next[assetId];
          return next;
        });
      }
    }
  };

  const hasCredential = Boolean(manageToken.trim() || adminSig.trim());

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleFilesSelected}
        className="sr-only"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--text)]">
            {photos.length} dari {maxPhotos} foto tersimpan
          </p>
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            {!orderCode || !hasCredential
              ? "Menyiapkan draf order sebelum unggah foto dapat dimulai."
              : "Foto dikompresi otomatis lalu diunggah satu per satu (JPG, PNG, WebP)."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={remainingSlots <= 0 || !orderCode || !hasCredential}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {remainingSlots <= 0
              ? `Batas ${maxPhotos} Foto Tercapai`
              : "Pilih Foto"}
          </span>
        </button>
      </div>

      <div id={statusRegionId} aria-live="polite" className="space-y-2">
        {noticeMessage ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
            {noticeMessage}
          </p>
        ) : null}

        {queue.length > 0 ? (
          <ul aria-label="Antrean unggah foto" className="space-y-2">
            {queue.map((item) => {
              const isError = item.status === "error";
              const isInProgress =
                item.status === "compressing" || item.status === "uploading";
              const canCancel =
                item.status === "waiting" || item.status === "error";

              return (
                <li
                  key={item.localId}
                  className={[
                    "flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between",
                    isError
                      ? "border-[var(--primary)] bg-[var(--bg)]"
                      : "border-[var(--border)] bg-[var(--bg)]",
                  ].join(" ")}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      {isInProgress ? (
                        <LoaderCircle
                          className="h-4 w-4 shrink-0 text-[var(--primary)] motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                      ) : isError ? (
                        <AlertCircle
                          className="h-4 w-4 shrink-0 text-[var(--primary)]"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="truncate text-sm font-medium text-[var(--text)]">
                        {item.filename}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--muted)]">
                      {isError && item.errorMessage
                        ? `Gagal: ${item.errorMessage}`
                        : QUEUE_STATUS_LABEL[item.status]}
                    </p>
                  </div>

                  {isError || canCancel ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {isError ? (
                        <button
                          type="button"
                          onClick={() => handleRetryQueueItem(item.localId)}
                          aria-label={`Coba lagi unggah ${item.filename}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        >
                          <RotateCcw
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Coba Lagi</span>
                        </button>
                      ) : null}

                      {canCancel ? (
                        <button
                          type="button"
                          onClick={() => handleCancelQueueItem(item.localId)}
                          aria-label={`Batalkan unggah ${item.filename}`}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        >
                          <X
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Batalkan</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      {photos.length === 0 && queue.length === 0 ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-6 text-center">
          <ImageIcon
            className="mx-auto h-7 w-7 text-[var(--muted)]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[var(--text)]">
            Belum ada foto yang diunggah
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Anda bisa menambahkan hingga {maxPhotos} foto kenangan, atau lanjutkan tanpa foto.
          </p>
        </div>
      ) : null}

      {photos.length > 0 ? (
        <ul aria-label="Daftar foto terunggah" className="space-y-3">
          {photos.map((photo, index) => {
            const remoteUrl = photoUrls[photo.assetId];
            const fallbackUrl = localPreviewUrls[photo.assetId];
            const remoteFailed = Boolean(failedRemoteAssets[photo.assetId]);
            const fallbackFailed = Boolean(failedFallbackAssets[photo.assetId]);

            const displayUrl =
              remoteUrl && !remoteFailed
                ? remoteUrl
                : fallbackUrl && !fallbackFailed
                  ? fallbackUrl
                  : "";

            const isPolaroid =
              enablePolaroidSelection && polaroidPhotoIndex === index;
            const isDeleting = Boolean(deletingAssetIds[photo.assetId]);
            const deleteError = deleteErrors[photo.assetId];
            const captionInputId = `${baseId}-caption-${photo.assetId}`;

            return (
              <li
                key={photo.assetId}
                className={[
                  "rounded-xl border p-3.5 transition-colors",
                  isPolaroid
                    ? "border-2 border-[var(--primary)] bg-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--surface)]",
                ].join(" ")}
              >
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
                  <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg)] sm:w-32">
                    {displayUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={displayUrl}
                        alt={
                          photo.caption.trim() || `Foto kenangan ${index + 1}`
                        }
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          if (remoteUrl && !remoteFailed) {
                            setFailedRemoteAssets((prev) => ({
                              ...prev,
                              [photo.assetId]: true,
                            }));
                          } else {
                            setFailedFallbackAssets((prev) => ({
                              ...prev,
                              [photo.assetId]: true,
                            }));
                          }
                        }}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center">
                        <ImageIcon
                          className="h-5 w-5 text-[var(--muted)]"
                          aria-hidden="true"
                        />
                        <span className="text-xs text-[var(--muted)]">
                          Pratinjau tidak tersedia
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={captionInputId}
                          className="text-sm font-medium text-[var(--text)]"
                        >
                          Keterangan foto {index + 1} (opsional)
                        </label>
                        <span className="text-xs text-[var(--muted)]">
                          {photo.caption.length}/{MAX_CAPTION_LENGTH}
                        </span>
                      </div>
                      <input
                        id={captionInputId}
                        type="text"
                        value={photo.caption}
                        onChange={(event) =>
                          handleCaptionChange(photo.assetId, event.target.value)
                        }
                        maxLength={MAX_CAPTION_LENGTH}
                        placeholder="Tulis keterangan singkat foto..."
                        className="min-h-[44px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      />
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                      {enablePolaroidSelection ? (
                        <button
                          type="button"
                          onClick={() => onPolaroidIndexChange(index)}
                          aria-pressed={isPolaroid}
                          className={[
                            "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                            isPolaroid
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                              : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                          ].join(" ")}
                        >
                          {isPolaroid ? (
                            <Check
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>
                            {isPolaroid
                              ? "Foto Polaroid Utama"
                              : "Jadikan Foto Polaroid"}
                          </span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => {
                          void handleDeletePhoto(photo.assetId);
                        }}
                        disabled={isDeleting}
                        aria-busy={isDeleting}
                        aria-label={`Hapus foto ke-${index + 1}`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{isDeleting ? "Menghapus..." : "Hapus"}</span>
                      </button>
                    </div>

                    {deleteError ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text)]"
                      >
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                          aria-hidden="true"
                        />
                        <span>Gagal menghapus foto: {deleteError}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
