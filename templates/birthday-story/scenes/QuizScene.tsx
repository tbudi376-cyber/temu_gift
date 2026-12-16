"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, CheckCircle2, Smile } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx, triggerHaptic } from "@/lib/sfx";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const CORRECT_FEEDBACK_LINES = [
  "Tepat sekali! Ingatanmu memang juara.",
  "Benar! Kamu masih ingat detail kecilnya.",
  "Pas sekali! Jawabanmu langsung tepat sasaran.",
] as const;

/**
 * Scene kuis `birthday-story` bergaya kartu permainan chunky dengan deretan stempel progres,
 * efek goyang saat keliru, dan suara/stempel saat tepat.
 */
export function QuizScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const giftTheme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const questions = content.scenes.quiz.questions;

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const safeQuestionIndex =
    questions.length > 0 ? Math.min(questionIndex, questions.length - 1) : 0;
  const prevQuestionIndexRef = useRef(safeQuestionIndex);

  useEffect(() => {
    if (prevQuestionIndexRef.current !== safeQuestionIndex) {
      prevQuestionIndexRef.current = safeQuestionIndex;
      if (safeQuestionIndex > 0) {
        questionHeadingRef.current?.focus();
      }
    }
  }, [safeQuestionIndex]);

  if (questions.length === 0) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col items-center px-1 pt-4 pb-20 text-center">
        <h1 className="text-base text-[var(--muted)]">
          Belum ada pertanyaan kuis di bagian ini.
        </h1>
        <button
          type="button"
          onClick={() => {
            playSfx("tap");
            onNext();
          }}
          className="gift-chunky-btn mt-6 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-6 py-3 font-playful text-base font-semibold text-[var(--on-primary)] sm:w-auto sm:min-w-[180px]"
        >
          Lanjut
        </button>
      </section>
    );
  }

  const currentQuestion = questions[safeQuestionIndex];
  const isLastQuestion = safeQuestionIndex >= questions.length - 1;
  const hasAnswered = selectedIndex !== null;
  const isCorrect = selectedIndex === currentQuestion.correctIndex;
  const correctOptionText =
    currentQuestion.options[currentQuestion.correctIndex] ?? "";

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const handleSelectOption = (optionIndex: number) => {
    if (hasAnswered) {
      return;
    }
    setSelectedIndex(optionIndex);
    if (optionIndex === currentQuestion.correctIndex) {
      playSfx("stamp");
      triggerHaptic(20);
    } else {
      playSfx("error");
      triggerHaptic([25, 35, 25]);
      setShakeNonce((prev) => prev + 1);
    }
  };

  const handleAdvance = () => {
    playSfx("tap");
    if (!isLastQuestion) {
      setQuestionIndex((prev) => prev + 1);
      setSelectedIndex(null);
      return;
    }
    onNext();
  };

  const feedbackText = isCorrect
    ? CORRECT_FEEDBACK_LINES[safeQuestionIndex % CORRECT_FEEDBACK_LINES.length]
    : `Hampir tepat! Jawabannya "${correctOptionText}", tapi tidak apa-apa, lanjut terus ya.`;

  return (
    <section
      aria-labelledby="quiz-question-heading"
      className="gift-paper-dots mx-auto flex w-full max-w-lg flex-col rounded-3xl px-2 pt-2 pb-16"
    >
      <div
        key={shouldReduceMotion ? "static-quiz" : `quiz-shake-${shakeNonce}`}
        className={[
          "w-full rounded-3xl border-2 bg-[var(--surface)] p-5 sm:p-7",
          giftTheme.preset.isDark
            ? "border-[var(--primary)] ring-2 ring-[var(--primary)]/20"
            : "border-[var(--text)]/80 shadow-[0_8px_0_rgba(0,0,0,0.1)]",
          !shouldReduceMotion && shakeNonce > 0 ? "animate-gift-shake" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* Deretan stempel progres pertanyaan */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <p className="font-playful text-sm font-semibold text-[var(--primary)]">
            Pertanyaan {safeQuestionIndex + 1} dari {questions.length}
          </p>

          <ol
            aria-label="Stempel progres kuis"
            className="flex items-center gap-1.5"
          >
            {questions.map((_, idx) => {
              const isPast = idx < safeQuestionIndex;
              const isCurrentDone = idx === safeQuestionIndex && hasAnswered;
              const isCurrent = idx === safeQuestionIndex && !hasAnswered;
              const stamped = isPast || isCurrentDone;

              return (
                <li
                  key={`stamp-${idx}`}
                  aria-hidden="true"
                  className={[
                    "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold",
                    stamped
                      ? "animate-gift-stamp-pop border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : isCurrent
                        ? "border-[var(--primary)] bg-[var(--bg)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]",
                  ].join(" ")}
                >
                  {stamped ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </li>
              );
            })}
          </ol>
        </div>

        <motion.div
          key={`question-${safeQuestionIndex}`}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0.01 }
              : {
                  duration: theme.motionConfig.durationSec * 0.7,
                  ease: easeTuple,
                }
          }
          className="w-full"
        >
          <h1
            ref={questionHeadingRef}
            id="quiz-question-heading"
            tabIndex={-1}
            className="break-words font-playful text-xl font-semibold leading-snug text-[var(--text)] focus:outline-none sm:text-2xl"
          >
            {currentQuestion.q}
          </h1>

          <div
            role="group"
            aria-label="Pilihan jawaban kuis"
            className="mt-5 space-y-3"
          >
            {currentQuestion.options.map((option, optionIdx) => {
              const isSelected = selectedIndex === optionIdx;
              const isRightOption = optionIdx === currentQuestion.correctIndex;
              const letter = OPTION_LETTERS[optionIdx] ?? String(optionIdx + 1);

              let buttonStyle =
                "border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--primary)] hover:bg-[var(--surface)]";
              let badgeStyle =
                "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]";

              if (hasAnswered) {
                if (isSelected && isRightOption) {
                  buttonStyle =
                    "border-2 border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]";
                  badgeStyle =
                    "border-[var(--on-primary)]/40 bg-[var(--on-primary)]/15 text-[var(--on-primary)]";
                } else if (isSelected && !isRightOption) {
                  buttonStyle =
                    "border-2 border-[var(--muted)] bg-[var(--bg)] text-[var(--text)]";
                  badgeStyle =
                    "border-[var(--muted)] bg-[var(--surface)] text-[var(--text)]";
                } else if (isRightOption) {
                  buttonStyle =
                    "border-2 border-[var(--primary)] bg-[var(--surface)] font-medium text-[var(--text)]";
                  badgeStyle =
                    "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]";
                } else {
                  buttonStyle =
                    "border-2 border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] opacity-75";
                  badgeStyle =
                    "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]";
                }
              }

              return (
                <button
                  key={`option-${safeQuestionIndex}-${optionIdx}`}
                  type="button"
                  onClick={() => handleSelectOption(optionIdx)}
                  aria-disabled={hasAnswered}
                  aria-pressed={isSelected}
                  className={[
                    "flex min-h-[48px] w-full items-center gap-3.5 rounded-xl px-4 py-3 text-left text-base font-normal transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none",
                    hasAnswered
                      ? "cursor-default"
                      : "cursor-pointer active:translate-y-[1px]",
                    buttonStyle,
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-playful text-sm font-semibold",
                      badgeStyle,
                    ].join(" ")}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 leading-snug">{option}</span>
                </button>
              );
            })}
          </div>

          {hasAnswered ? (
            <motion.div
              role="status"
              aria-live="polite"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.01 }
                  : { duration: 0.3, ease: easeTuple }
              }
              className="mt-5 space-y-5"
            >
              <div
                className={[
                  "flex items-start gap-3 rounded-xl border-2 bg-[var(--bg)] px-4 py-3.5 text-base leading-relaxed text-[var(--text)]",
                  isCorrect
                    ? "border-[var(--primary)]"
                    : "border-[var(--border)]",
                ].join(" ")}
              >
                {isCorrect ? (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Smile
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                )}
                <span>{feedbackText}</span>
              </div>

              <button
                type="button"
                onClick={handleAdvance}
                className="gift-chunky-btn inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-6 py-3 font-playful text-base font-semibold text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto sm:min-w-[200px]"
              >
                {isLastQuestion ? "Lanjut" : "Pertanyaan Berikutnya"}
              </button>
            </motion.div>
          ) : null}
        </motion.div>
      </div>
    </section>
  );
}
