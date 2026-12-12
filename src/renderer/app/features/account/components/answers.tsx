import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, LoaderCircle, Play, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, m } from "motion/react";
import { useTranslation } from "react-i18next";
import { SectionTitle } from "@/components/section-title";
import type { Scorecard } from "@shared/scorecard/scorecard.schema";
import { CodeBlock, QuestionContent } from "@/features/interview";
import { useLeavingProps } from "@/components/motion";
import { cn } from "@/lib/cn";
import { duration, spring } from "@/lib/motion";
import { spokenAnswerQuery } from "../queries/account.queries";

type Question = Scorecard["questions"][number];

const isWrong = (q: Question) => q.kind === "mcq" && q.isCorrect === false;
export const hasAnswer = (q: Question) => q.hasAudio || q.answer.trim() !== "";

function SpokenAnswer({ id, index }: { id: string; index: number }) {
  const { t } = useTranslation();
  const [wanted, setWanted] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const audio = useQuery({ ...spokenAnswerQuery(id, index), enabled: wanted });
  const src = useMemo(
    () =>
      audio.data
        ? URL.createObjectURL(new Blob([audio.data.bytes], { type: audio.data.type }))
        : null,
    [audio.data],
  );
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );

  const failed = audio.isError || playbackFailed;

  if (src && !playbackFailed) {
    return (
      <audio
        controls
        autoPlay
        src={src}
        className="w-full max-w-md"
        aria-label={t("scorecard.playbackLabel")}
        onError={() => setPlaybackFailed(true)}
      >
        {t("scorecard.audioUnsupported")}
      </audio>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={audio.isFetching}
        onClick={() => {
          if (!failed) return setWanted(true);
          setPlaybackFailed(false);
          void audio.refetch();
        }}
        className="inline-flex h-9 items-center gap-2 rounded-full border bg-card ps-2 pe-4 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60"
      >
        <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
          {audio.isFetching ? (
            <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <Play aria-hidden className="size-3 translate-x-px fill-current" />
          )}
        </span>
        {audio.isFetching
          ? t("scorecard.audioLoading")
          : failed
            ? t("account.retry")
            : t("scorecard.play")}
      </button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("scorecard.audioFailed")}
        </p>
      )}
    </div>
  );
}

function Response({ q, id, index }: { q: Question; id: string; index: number }) {
  const { t } = useTranslation();

  if (q.kind === "mcq" && q.options.length > 0) {
    return (
      <ul className="flex flex-col gap-1.5">
        {q.options.map((option) => {
          const chosen = option === q.answer;
          const correct = q.correctAnswer !== null && option === q.correctAnswer;
          return (
            <li
              key={option}
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm",
                chosen && q.isCorrect && "border-band-strong/35 bg-band-strong-muted",
                chosen && q.isCorrect === false && "border-band-low/35 bg-band-low-muted",
                correct && !chosen && "border-band-strong/35",
              )}
            >
              <span className="flex min-w-0 items-center gap-2 wrap-anywhere">
                {chosen && q.isCorrect && <Check aria-hidden className="size-4 text-band-strong" />}
                {chosen && q.isCorrect === false && (
                  <X aria-hidden className="size-4 text-band-low" />
                )}
                {correct && !chosen && <Check aria-hidden className="size-4 text-band-strong" />}
                {option}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {chosen ? t("scorecard.yourAnswer") : correct ? t("scorecard.correctAnswer") : null}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  if (q.kind === "audio") {
    return q.hasAudio ? (
      <SpokenAnswer id={id} index={index} />
    ) : (
      <p className="text-sm text-muted-foreground">{t("scorecard.noAudio")}</p>
    );
  }
  if (!q.answer) return <p className="text-sm text-muted-foreground">{t("scorecard.noAnswer")}</p>;
  if (q.kind === "coding") return <CodeBlock code={q.answer} />;
  return (
    <p className="max-w-prose text-sm text-pretty wrap-anywhere whitespace-pre-line">{q.answer}</p>
  );
}

function AnswerRow({ children }: { children: ReactNode }) {
  const leaving = useLeavingProps();
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: duration.fast } }}
      transition={spring}
      className="bg-card"
      {...leaving}
    >
      {children}
    </m.li>
  );
}

export function Answers({ id, questions }: { id: string; questions: Scorecard["questions"] }) {
  const { t } = useTranslation();
  const [onlyWrong, setOnlyWrong] = useState(false);
  const numbered = questions.map((q, i) => ({ q, number: i + 1 }));
  const shown = numbered.filter(({ q }) => !onlyWrong || isWrong(q));
  const anyWrong = questions.some(isWrong);

  return (
    <section aria-labelledby="answers" className="flex flex-col gap-5 border-t pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <SectionTitle id="answers">{t("scorecard.answers")}</SectionTitle>
          <p className="text-sm text-muted-foreground">{t("scorecard.answersHint")}</p>
        </div>
        {anyWrong && (
          <div
            role="group"
            aria-label={t("scorecard.filter.label")}
            className="flex rounded-lg border bg-card p-0.5 text-sm"
          >
            {[false, true].map((wrong) => (
              <button
                key={String(wrong)}
                type="button"
                aria-pressed={onlyWrong === wrong}
                onClick={() => setOnlyWrong(wrong)}
                className="relative min-h-9 rounded-md px-3 py-1 text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring aria-pressed:font-medium aria-pressed:text-foreground"
              >
                {onlyWrong === wrong && (
                  <m.span
                    layoutId="answers-filter"
                    className="absolute inset-0 rounded-md bg-muted"
                    transition={spring}
                  />
                )}
                <span className="relative">
                  {wrong ? t("scorecard.filter.wrong") : t("scorecard.filter.all")}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("scorecard.none")}</p>
      ) : (
        <ol className="relative divide-y overflow-hidden rounded-xl border bg-card">
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map(({ q, number }) => (
              <AnswerRow key={number}>
                <details className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 outline-none hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {t("scorecard.question", { number })}
                    </span>
                    <span className="min-w-0 flex-1 basis-48 text-sm wrap-anywhere text-muted-foreground">
                      {q.text.replaceAll(/[`#*_]/g, "")}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {t(`scorecard.kind.${q.kind}`)}
                    </span>
                    {!hasAnswer(q) || q.kind !== "mcq" || q.isCorrect === null ? (
                      <span className="text-xs text-muted-foreground">
                        {hasAnswer(q)
                          ? t("scorecard.answerNotMarked", { defaultValue: "Not marked" })
                          : t("scorecard.answerMissing", { defaultValue: "Unanswered" })}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "flex shrink-0 items-center gap-1 text-xs font-medium",
                          q.isCorrect ? "text-band-strong" : "text-band-low",
                        )}
                      >
                        {q.isCorrect ? (
                          <Check aria-hidden className="size-3.5" />
                        ) : (
                          <X aria-hidden className="size-3.5" />
                        )}
                        {q.isCorrect ? t("scorecard.isCorrect") : t("scorecard.isWrong")}
                      </span>
                    )}
                    <ChevronDown
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <div className="flex flex-col gap-5 border-t bg-background/60 px-5 py-5">
                    <QuestionContent source={q.text} className="text-sm" />
                    <div className="flex flex-col gap-2">
                      {(q.kind !== "mcq" || q.options.length === 0) && (
                        <h3 className="text-xs font-medium text-muted-foreground">
                          {t("scorecard.yourAnswer")}
                        </h3>
                      )}
                      <Response q={q} id={id} index={number - 1} />
                    </div>
                    {q.feedback && (
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-xs font-medium text-muted-foreground">
                          {t("scorecard.assessment")}
                        </h3>
                        <p className="max-w-prose text-sm text-pretty">{q.feedback}</p>
                      </div>
                    )}
                  </div>
                </details>
              </AnswerRow>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}
