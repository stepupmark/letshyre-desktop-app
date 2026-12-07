import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, FileSearch } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { METRIC_KEYS, type Scorecard } from "@shared/scorecard/scorecard.schema";
import { cn } from "@/lib/cn";
import { AppError } from "@/lib/ipc-client";
import { scorecardQuery, scorecardsQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { isMarked } from "../lib/sections";
import { changeSince } from "../lib/history";
import { Answers } from "./answers";
import { Block, LoadFailed, Loading, PageMessage } from "./page-state";
import { ScoreChange } from "./score-change";
import { Fill } from "@/components/motion";
import { ScoreScale } from "@/components/score-scale";
import { PageTitle } from "@/components/page-title";

// The server said no, or the link was never a card: trying again won't help.
const isMissing = (error: Error | null) =>
  error instanceof AppError && (error.code === "REJECTED" || error.code === "BAD_INPUT");

function Chapter({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-6 border-t pt-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12"
    >
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {hint && <p className="text-sm text-pretty text-muted-foreground">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Meter({ label, value }: { label: string; value: number | null }) {
  return (
    <li className="grid grid-cols-[10rem_minmax(0,1fr)_2.5rem] items-center gap-4 text-sm">
      <span>{label}</span>
      <Fill
        amount={(value ?? 0) / 100}
        delay={0.3}
        className="h-1.5 rounded-full bg-muted"
        fillClassName="bg-primary"
      />
      <span className="text-end font-medium tabular-nums">{value ?? "—"}</span>
    </li>
  );
}

function SectionScores({ sections }: { sections: Scorecard["sections"] }) {
  const { t } = useTranslation();
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-start text-xs text-muted-foreground">
            <th scope="col" className="pb-2 text-start font-medium">
              {t("scorecard.type")}
            </th>
            <th scope="col" className="pb-2 text-end font-medium">
              {t("scorecard.score")}
            </th>
            <th scope="col" className="pb-2 text-end font-medium">
              {t("scorecard.correct")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {sections.map((section) => (
            <tr key={section.key}>
              <th scope="row" className="py-3 text-start font-normal">
                {t(`scorecard.section.${section.key}`)}
              </th>
              <td className="py-3 text-end font-medium tabular-nums">{section.score}</td>
              <td className="py-3 text-end text-muted-foreground tabular-nums">
                {isMarked(section.key)
                  ? t("scorecard.correctOf", { correct: section.correct, count: section.count })
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sections.some((section) => !isMarked(section.key)) && (
        <p className="text-xs text-muted-foreground">{t("scorecard.notMarked")}</p>
      )}
    </div>
  );
}

function InsightGroup({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "strength" | "gap";
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">{title}</h3>
      <ul className="flex flex-col gap-2.5 text-sm">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-pretty">
            <span
              aria-hidden
              className={cn(
                "mt-2 size-1.5 shrink-0 rounded-full",
                tone === "strength" ? "bg-band-strong" : "bg-band-partial",
              )}
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Summary({ report, id }: { report: Scorecard; id: string }) {
  const { t } = useTranslation();
  const strength = report.strengths[0] ?? null;
  const gap = report.improve[0] ?? null;
  const hasFeedback = Boolean(strength || gap);

  return (
    <section
      className={cn(
        "grid overflow-hidden rounded-xl border bg-card",
        hasFeedback && "md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
      )}
    >
      <div className="flex min-w-0 flex-col justify-center gap-4 p-6 lg:p-8">
        {report.score === null ? (
          <p className="text-muted-foreground">{t("scorecard.notScored")}</p>
        ) : (
          <ScoreScale score={report.score} animationId={id} />
        )}
      </div>
      {hasFeedback && (
        <dl className="flex flex-col justify-center divide-y border-t bg-surface-tint md:border-s md:border-t-0">
          {strength && (
            <div className="flex flex-col gap-1.5 p-6">
              <dt className="text-sm font-semibold text-band-strong">{t("scorecard.strength")}</dt>
              <dd className="text-sm text-pretty">{strength}</dd>
            </div>
          )}
          {gap && (
            <div className="flex flex-col gap-1.5 p-6">
              <dt className="text-sm font-semibold text-band-partial">{t("scorecard.workOn")}</dt>
              <dd className="text-sm text-pretty">{gap}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}

function Report({ id, report }: { id: string; report: Scorecard }) {
  const { t } = useTranslation();
  const date = dateOf(report.takenAt);
  const list = useQuery(scorecardsQuery()).data;
  const change = list ? changeSince(list, id) : null;
  const hasMetrics = METRIC_KEYS.some((key) => report.metrics[key] != null);

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <PageTitle size="page" className="first-letter:uppercase">
          {report.role ?? t("scorecards.interview")}
        </PageTitle>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {date && <span>{t("scorecard.taken", { date })}</span>}
          <span>{t("scorecard.answered", { count: report.questions.length })}</span>
          {change && <ScoreChange change={change} />}
        </p>
      </header>

      <Summary key={id} report={report} id={id} />

      {hasMetrics && (
        <Chapter
          id="communication"
          title={t("scorecard.communication")}
          hint={t("scorecard.communicationHint")}
        >
          <ul className="flex max-w-2xl flex-col gap-4">
            {METRIC_KEYS.map((key) => (
              <Meter
                key={key}
                label={t(`scorecard.metrics.${key}`)}
                value={report.metrics[key] ?? null}
              />
            ))}
          </ul>
        </Chapter>
      )}

      {report.sections.length > 0 && (
        <Chapter id="types" title={t("scorecard.types")} hint={t("scorecard.typesHint")}>
          <SectionScores sections={report.sections} />
        </Chapter>
      )}

      {(report.strengths.length > 1 || report.improve.length > 1) && (
        <Chapter id="insights" title={t("scorecard.insights")}>
          <div className="grid gap-8 md:grid-cols-2">
            <InsightGroup
              title={t("scorecard.strengths")}
              items={report.strengths.slice(1)}
              tone="strength"
            />
            <InsightGroup
              title={t("scorecard.improve")}
              items={report.improve.slice(1)}
              tone="gap"
            />
          </div>
        </Chapter>
      )}

      <Answers id={id} questions={report.questions} />
    </article>
  );
}

export function ScorecardScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const query = useQuery(scorecardQuery(id));

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/scorecards"
        className="-ms-1 inline-flex items-center gap-1 self-start rounded-md px-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {t("scorecard.back")}
      </Link>
      {query.data ? (
        <Report id={id} report={query.data} />
      ) : isMissing(query.error) ? (
        <PageMessage
          icon={FileSearch}
          title={<PageTitle size="notice">{t("scorecard.missingTitle")}</PageTitle>}
          body={t("scorecard.missingBody")}
        />
      ) : query.isError ? (
        <LoadFailed onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      ) : (
        <Loading label={t("scorecard.loading")}>
          <Block className="h-10 w-72" />
          <Block className="h-72" />
        </Loading>
      )}
    </div>
  );
}
