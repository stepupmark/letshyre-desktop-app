import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, FileSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ScoreChapter,
  ScoreInsights,
  ScoreMetrics,
  ScoreSummary,
  hasMetrics,
} from "@/components/scorecard";
import { Link } from "react-router";
import type { Scorecard } from "@shared/scorecard/scorecard.schema";
import { AppError } from "@/lib/ipc-client";
import { scorecardQuery, scorecardsQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { isMarked } from "../lib/sections";
import { changeSince } from "../lib/history";
import { Answers, hasAnswer } from "./answers";
import { LoadFailed, PageMessage } from "./page-state";
import { ScoreChange } from "./score-change";
import { PageTitle } from "@/components/page-title";

const isMissing = (error: Error | null) =>
  error instanceof AppError && (error.code === "REJECTED" || error.code === "BAD_INPUT");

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

function Report({ id, report }: { id: string; report: Scorecard }) {
  const { t } = useTranslation();
  const date = dateOf(report.takenAt);
  const list = useQuery(scorecardsQuery()).data;
  const change = list ? changeSince(list, id) : null;

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <PageTitle size="page" className="first-letter:uppercase">
          {report.role ?? t("scorecards.interview")}
        </PageTitle>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {date && <span>{t("scorecard.taken", { date })}</span>}
          <span>
            {t("scorecard.answered", { count: report.questions.filter(hasAnswer).length })}
          </span>
          {change && <ScoreChange change={change} />}
        </p>
      </header>

      <ScoreSummary
        key={id}
        score={report.score}
        strength={report.strengths[0] ?? null}
        gap={report.improve[0] ?? null}
        animationId={id}
      />

      {hasMetrics(report.metrics) && <ScoreMetrics metrics={report.metrics} />}

      {report.sections.length > 0 && (
        <ScoreChapter id="types" title={t("scorecard.types")} hint={t("scorecard.typesHint")}>
          <SectionScores sections={report.sections} />
        </ScoreChapter>
      )}

      <ScoreInsights
        groups={[
          { title: t("scorecard.strengths"), items: report.strengths.slice(1), tone: "strength" },
          { title: t("scorecard.improve"), items: report.improve.slice(1), tone: "gap" },
        ]}
      />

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
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </Loading>
      )}
    </div>
  );
}
