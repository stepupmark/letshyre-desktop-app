import { useQuery } from "@tanstack/react-query";
import { FileSearch } from "lucide-react";
import { useNavigate } from "react-router";
import { BackLink } from "@/components/back-link";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { ScoreReportView } from "@/components/scorecard";
import type { Scorecard } from "@shared/scorecard/scorecard.schema";
import { AppError } from "@/lib/ipc-client";
import { fromAccount } from "@/lib/score-report";
import { scorecardQuery, scorecardsQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { changeSince } from "../lib/history";
import { SpokenAnswer } from "./spoken-answer";
import { PageBody } from "./page-body";
import { LoadFailed, PageMessage } from "./page-state";
import { ScoreChange } from "./score-change";
import { PageTitle } from "@/components/page-title";

const isMissing = (error: Error | null) =>
  error instanceof AppError && (error.code === "REJECTED" || error.code === "BAD_INPUT");

function Back() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <BackLink
      label={t("scorecard.back")}
      name={t("setupBack.to", { step: t("scorecard.back") })}
      onBack={() => void navigate("/scorecards")}
    />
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
    <ScoreReportView
      key={id}
      report={view}
      animationId={id}
      header={
        <div className="flex flex-col items-start gap-5">
          <Back />
          <div className="flex flex-col gap-2">
            <PageTitle size="page" className="first-letter:uppercase">
              {report.role ?? t("scorecards.interview")}
            </PageTitle>
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              {date && <span>{t("scorecard.taken", { date })}</span>}
              <span>{t("scorecard.answered", { count: answered })}</span>
              {change && <ScoreChange change={change} />}
            </p>
          </div>
        </div>
      }
      renderAudio={(q) =>
        q.hasAudio ? (
          <SpokenAnswer id={id} index={q.number - 1} />
        ) : (
          <p className="text-muted-foreground">{t("scorecard.noAudio")}</p>
        )
      }
    />
  );
}

export function ScorecardScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const query = useQuery(scorecardQuery(id));
  if (query.data) return <Report id={id} report={query.data} />;

  return (
    <PageBody className="gap-6">
      <Back />
      {isMissing(query.error) ? (
        <PageMessage
          icon={FileSearch}
          title={<PageTitle size="notice">{t("scorecard.missingTitle")}</PageTitle>}
          body={t("scorecard.missingBody")}
        />
      ) : query.isError ? (
        <LoadFailed onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      ) : (
        <Loading label={t("scorecard.loading")} className="gap-8">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </Loading>
      )}
    </PageBody>
  );
}
