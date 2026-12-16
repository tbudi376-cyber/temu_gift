"use client";

import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Eye, EyeOff, Lock, MailOpen } from "lucide-react";
import {
  GiftPaperCard,
  GiftPrimaryButton,
} from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx, triggerHaptic } from "@/lib/sfx";

export interface UnlockSubmitResult {
  ok: boolean;
  errorMessage?: string;
  rateLimited?: boolean;
}

export interface UnlockSceneProps {
  hint: string;
  recipientName?: string;
  heading?: string;
  onSubmitPassword: (password: string) => Promise<UnlockSubmitResult>;
}

/**
 * Layar pembuka bersandi lintas-template dengan estetika amplop tersegel sebelum gift dibuka.
 */
export function UnlockScene({
  hint,
  recipientName,
  heading,
  onSubmitPassword,
}: UnlockSceneProps) {
  const theme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);

  const triggerErrorFeedback = (message: string) => {
    setErrorMessage(message);
    setShakeNonce((prev) => prev + 1);
    playSfx("error");
    triggerHaptic([30, 40, 30]);
  };

  const trimmedHint = hint.trim();
  const trimmedRecipient = recipientName?.trim();
  const displayHeading = heading?.trim() || "Buka Amplop Hadiahmu";
  const describedByIds = [
    trimmedHint ? "unlock-hint" : null,
    errorMessage ? "unlock-error" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (password.trim().length === 0) {
      triggerErrorFeedback("Masukkan kata sandi terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await onSubmitPassword(password);
      if (result.ok) {
        playSfx("envelopeOpen");
        triggerHaptic(20);
      } else if (result.rateLimited) {
        triggerErrorFeedback(
          result.errorMessage?.trim() ||
            "Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.",
        );
      } else {
        triggerErrorFeedback(
          result.errorMessage?.trim() ||
            "Kata sandi belum cocok. Coba periksa kembali, ya.",
        );
      }
    } catch {
      triggerErrorFeedback(
        "Terjadi kendala saat memeriksa kata sandi. Silakan coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="gift-paper-dots mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 pt-8 pb-28">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : {
                duration: theme.motionConfig.durationSec,
                ease: [
                  theme.motionConfig.ease[0],
                  theme.motionConfig.ease[1],
                  theme.motionConfig.ease[2],
                  theme.motionConfig.ease[3],
                ],
              }
        }
        className="w-full max-w-md"
      >
        <div
          key={shouldReduceMotion ? "static" : `shake-${shakeNonce}`}
          className={
            !shouldReduceMotion && shakeNonce > 0 ? "animate-gift-shake" : ""
          }
        >
          <GiftPaperCard
            as="section"
            elevation="subtle"
            padding="none"
            aria-labelledby="unlock-heading"
            className="w-full overflow-hidden"
          >
            {/* Aksen lipatan flap amplop di bagian atas kartu */}
            <div
              aria-hidden="true"
              className="relative h-10 w-full border-b border-[var(--border)] bg-[var(--bg)]/80"
            >
              <svg
                viewBox="0 0 400 40"
                className="h-full w-full text-[var(--border)]"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 0 L200 34 L400 0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            <div className="p-6 sm:p-8">
              <div className="mb-6 flex flex-col items-center border-b border-[var(--border)] pb-6 text-center">
                <div
                  aria-hidden="true"
                  className="relative -mt-12 mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[var(--primary)] text-[var(--on-primary)] shadow-md"
                >
                  <MailOpen className="h-6 w-6" />
                  <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]">
                    <Lock className="h-3 w-3" />
                  </span>
                </div>

            {trimmedRecipient ? (
              <p className="mb-1.5 text-sm font-medium text-[var(--primary)]">
                Untuk {trimmedRecipient}
              </p>
            ) : null}

            <h1
              id="unlock-heading"
              className="font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-[26px]"
            >
              {displayHeading}
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              Masukkan kata sandi dari pengirim untuk membuka halaman hadiah ini.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="gift-unlock-password"
                className="block text-sm font-medium text-[var(--text)]"
              >
                Kata sandi
              </label>
              <div className="relative mt-2 flex items-center">
                <input
                  id="gift-unlock-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errorMessage) {
                      setErrorMessage(null);
                    }
                  }}
                  disabled={isSubmitting}
                  autoComplete="off"
                  placeholder="Ketik kata sandi di sini"
                  aria-invalid={errorMessage !== null}
                  aria-describedby={describedByIds || undefined}
                  className={[
                    "min-h-[48px] w-full rounded-xl border bg-[var(--bg)] py-3 pr-13 pl-4 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60",
                    errorMessage
                      ? "border-[var(--primary)]"
                      : "border-[var(--muted)]/70",
                  ].join(" ")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-1 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {trimmedHint ? (
              <p
                id="unlock-hint"
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--muted)]"
              >
                <span className="font-medium text-[var(--text)]">
                  Petunjuk:
                </span>{" "}
                {trimmedHint}
              </p>
            ) : null}

            {errorMessage ? (
              <div
                id="unlock-error"
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <GiftPrimaryButton
              type="submit"
              fullWidth
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Memeriksa kata sandi..." : "Buka Hadiah"}
            </GiftPrimaryButton>
          </form>
            </div>
          </GiftPaperCard>
        </div>
      </motion.div>
    </main>
  );
}
