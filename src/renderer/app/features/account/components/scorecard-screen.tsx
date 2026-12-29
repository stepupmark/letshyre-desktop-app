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
import { useSessionStore } from "@/features/session";
import { fromAccount } from "@/lib/score-report";
import { scorecardQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { CandidateAvatar } from "./candidate-avatar";
import { SpokenAnswer } from "./spoken-answer";
import { PageBody } from "./page-body";
import { LoadFailed, PageMessage } from "./page-state";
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
  const name = useSessionStore((state) => state.snapshot.user?.name ?? "");
  const facts = [report.role, date && t("scorecard.taken", { date })].filter(Boolean);

  return (
    <ScoreReportView
      key={id}
      report={fromAccount(report)}
      animationId={id}
      back={<Back />}
      avatar={<CandidateAvatar name={name} large className="size-20" />}
      header={
        <>
          <PageTitle className="text-brand-text">{t("scorecard.title")}</PageTitle>
          <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
            {facts.join(" · ")}
          </p>
        </>
      }
      renderAudio={(q) =>
        q.hasAudio ? (
          <SpokenAnswer id={id} index={q.number - 1} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("scorecard.noAudio")}</p>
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
        <Loading label={t("scorecard.loading")} className="gap-10">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </Loading>
      )}
    </PageBody>
  );
}
