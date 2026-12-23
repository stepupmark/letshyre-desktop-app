import { useQuery } from "@tanstack/react-query";
import { FileSearch } from "lucide-react";
import { useNavigate } from "react-router";
import { BackLink } from "@/components/back-link";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { ScoreChapter, ScoreReportView } from "@/components/scorecard";
import type { Scorecard } from "@shared/scorecard/scorecard.schema";
import { AppError } from "@/lib/ipc-client";
import { fromAccount } from "@/lib/score-report";
import { scorecardQuery, scorecardsQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { isMarked } from "../lib/sections";
import { changeSince } from "../lib/history";
import { SpokenAnswer } from "./spoken-answer";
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
          <tr className="border-b text-start text-sm text-muted-foreground">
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
              <td className="py-3 text-end font-figures font-medium">{section.score}</td>
              <td className="py-3 text-end font-figures text-muted-foreground">
                {isMarked(section.key)
                  ? t("scorecard.correctOf", { correct: section.correct, count: section.count })
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {sections.some((section) => !isMarked(section.key)) && (
        <p className="text-sm text-muted-foreground">{t("scorecard.notMarked")}</p>
      )}
    </div>
  );
}

function Report({ id, report }: { id: string; report: Scorecard }) {
  const { t } = useTranslation();
  const date = dateOf(report.takenAt);
  const list = useQuery(scorecardsQuery()).data;
  const change = list ? changeSince(list, id) : null;
  const view = fromAccount(report);
  const answered = view.questions.filter((q) => q.result !== "unanswered").length;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <PageTitle size="page" className="first-letter:uppercase">
          {report.role ?? t("scorecards.interview")}
        </PageTitle>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {date && <span>{t("scorecard.taken", { date })}</span>}
          <span>{t("scorecard.answered", { count: answered })}</span>
          {change && <ScoreChange change={change} />}
        </p>
      </header>

      <ScoreReportView
        key={id}
        report={view}
        animationId={id}
        renderAudio={(q) =>
          q.hasAudio ? (
            <SpokenAnswer id={id} index={q.number - 1} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("scorecard.noAudio")}</p>
          )
        }
      >
        {report.sections.length > 0 && (
          <ScoreChapter id="types" title={t("scorecard.types")} hint={t("scorecard.typesHint")}>
            <SectionScores sections={report.sections} />
          </ScoreChapter>
        )}
      </ScoreReportView>
    </article>
  );
}

export function ScorecardScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const query = useQuery(scorecardQuery(id));
  const navigate = useNavigate();

  return (
    <div className="flex flex-col gap-6">
      <BackLink
        label={t("scorecard.back")}
        name={t("setupBack.to", { step: t("scorecard.back") })}
        onBack={() => void navigate("/scorecards")}
      />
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
          <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <Skeleton className="h-64 rounded-xl" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
              <Skeleton className="h-48 rounded-xl" />
            </div>
          </div>
        </Loading>
      )}
    </div>
  );
}
