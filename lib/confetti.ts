import confetti from "canvas-confetti";

let mainThreadConfetti: confetti.CreateTypes | null = null;

function getConfettiInstance(): confetti.CreateTypes | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!mainThreadConfetti) {
    // Nonaktifkan web worker (blob:) agar mematuhi Content-Security-Policy ketat.
    mainThreadConfetti = confetti.create(undefined, {
      useWorker: false,
      resize: true,
    });
  }
  return mainThreadConfetti;
}

/**
 * Menjalankan efek konfeti di main thread tanpa membuat blob Web Worker.
 */
export function fireConfetti(options?: confetti.Options): void {
  try {
    const instance = getConfettiInstance();
    if (!instance) {
      return;
    }
    void instance(options);
  } catch {
    // Abaikan bila canvas tidak tersedia di lingkungan browser/uji tertentu
  }
}

/**
 * Menghentikan efek konfeti yang sedang berjalan pada instance bersama.
 */
export function resetConfetti(): void {
  if (typeof window === "undefined" || !mainThreadConfetti) {
    return;
  }
  try {
    mainThreadConfetti.reset();
  } catch {
    // Abaikan bila canvas tidak tersedia di lingkungan browser/uji tertentu
  }
}

/**
 * Khusus pengujian unit untuk mereset cache singleton di memori.
 */
export function __resetConfettiCacheForTest(): void {
  mainThreadConfetti = null;
}
