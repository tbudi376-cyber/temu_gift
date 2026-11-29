"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Smile } from "lucide-react";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

const CORRECT_FEEDBACK_LINES = [
  "Tepat sekali! Ingatanmu memang juara.",
  "Benar! Kamu masih ingat detail kecilnya.",
  "Pas sekali! Jawabanmu langsung tepat sasaran.",
] as const;

/**
 * Scene kuis ringan satu pertanyaan per layar dengan umpan balik hangat.
 */
export function QuizScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const questions = content.scenes.quiz.questions;

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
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
          onClick={onNext}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] sm:w-auto sm:min-w-[180px]"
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
  };

  const handleAdvance = () => {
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
      className="mx-auto flex w-full max-w-lg flex-col px-1 pt-2 pb-20"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--muted)]">
          Pertanyaan {safeQuestionIndex + 1} dari {questions.length}
        </p>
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
          className="font-serif text-xl font-semibold leading-snug text-[var(--text)] focus:outline-none sm:text-2xl"
        >
          {currentQuestion.q}
        </h1>

        <div
          role="group"
          aria-label="Pilihan jawaban kuis"
          className="mt-6 space-y-3"
        >
          {currentQuestion.options.map((option, optionIdx) => {
            const isSelected = selectedIndex === optionIdx;
            const isRightOption = optionIdx === currentQuestion.correctIndex;
            const letter = OPTION_LETTERS[optionIdx] ?? String(optionIdx + 1);

            let buttonStyle =
              "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]";
            let badgeStyle =
              "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]";

            if (hasAnswered) {
              if (isSelected && isRightOption) {
                buttonStyle =
                  "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]";
                badgeStyle =
                  "border-[var(--on-primary)]/40 bg-[var(--on-primary)]/15 text-[var(--on-primary)]";
              } else if (isSelected && !isRightOption) {
                buttonStyle =
                  "border-[var(--muted)] bg-[var(--bg)] text-[var(--text)]";
                badgeStyle =
                  "border-[var(--muted)] bg-[var(--surface)] text-[var(--text)]";
              } else if (isRightOption) {
                buttonStyle =
                  "border-[var(--primary)] bg-[var(--surface)] font-medium text-[var(--text)]";
                badgeStyle =
                  "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]";
              } else {
                buttonStyle =
                  "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]";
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
                  "flex min-h-[48px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-base font-normal transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  hasAnswered ? "cursor-default" : "cursor-pointer",
                  buttonStyle,
                ].join(" ")}
              >
                <span
                  aria-hidden="true"
                  className={[
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold",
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
                "flex items-start gap-3 rounded-xl border bg-[var(--surface)] px-4 py-3.5 text-base leading-relaxed text-[var(--text)]",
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
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto sm:min-w-[200px]"
            >
              {isLastQuestion ? "Lanjut" : "Pertanyaan Berikutnya"}
            </button>
          </motion.div>
        ) : null}
      </motion.div>
    </section>
  );
}
