import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { ScorecardItem } from "@shared/scorecard/scorecard.schema";
import { Loading } from "@/components/loading";
import { Panel, PanelHeader } from "@/components/panel";
import { ScoreRing } from "@/components/scorecard";
import { SectionTitle } from "@/components/section-title";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { scorecardsQuery } from "../queries/account.queries";
import { dateOf } from "../lib/format";
import { changeSince } from "../lib/history";
import { CardLink } from "./card-link";
import { PageBody } from "./page-body";
import { LoadFailed, PageHeader } from "./page-state";
import { ScoreChange } from "./score-change";

function Latest({ items, item }: { items: ScorecardItem[]; item: ScorecardItem }) {
  const { t } = useTranslation();
  const date = dateOf(item.takenAt);
  const change = changeSince(items, item.id);
  return (
    <Panel className="flex flex-wrap items-center gap-x-7 gap-y-5 px-8 py-7 short:px-6 short:py-5">
      <ScoreRing score={item.score} size="md" animationId={`list:${item.id}`} />
      <div className="min-w-0 flex-1 basis-60">
        <SectionTitle className="first-letter:uppercase">
          {item.role ?? t("scorecards.interview")}
        </SectionTitle>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {t("scorecards.latest")}
          {date && `, ${date}`}
        </p>
        {change && <ScoreChange change={change} className="mt-1.5 text-sm" />}
      </div>
      <CardLink item={item} data-slot="button" className={cn(buttonVariants(), "h-10 press px-4")}>
        {t("scorecards.open")}
        <ArrowRight aria-hidden className="rtl:-scale-x-100" />
      </CardLink>
    </Panel>
  );
}

function Earlier({ items }: { items: ScorecardItem[] }) {
  const { t } = useTranslation();
  return (
    <Panel aria-labelledby="earlier" className="overflow-hidden">
      <PanelHeader titleId="earlier" title={t("scorecards.earlier")} />
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id}>
            <CardLink
              item={item}
              className="group flex min-h-18 items-center gap-5 px-6 py-3 transition-colors outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium first-letter:uppercase">
                  {item.role ?? t("scorecards.interview")}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {dateOf(item.takenAt) ?? t("scorecards.noDate")}
                </span>
              </span>
              {item.score === null ? (
                <span className="text-sm text-muted-foreground">{t("scorecards.notScored")}</span>
              ) : (
                <span className="font-figures text-label">{item.score}</span>
              )}
              <ChevronRight
                aria-hidden
                className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </CardLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Empty() {
  const { t } = useTranslation();
  return (
    <Panel className="flex flex-col items-start p-8">
      <SectionTitle>{t("scorecards.emptyTitle")}</SectionTitle>
      <p className="mt-1 text-muted-foreground">{t("scorecards.emptyBody")}</p>
      <Link
        to="/dashboard"
        data-slot="button"
        className={cn(buttonVariants({ variant: "outline" }), "mt-6 h-10 px-4")}
      >
        {t("scorecards.emptyAction")}
      </Link>
    </Panel>
  );
}

function List({ items }: { items: ScorecardItem[] }) {
  const [latest, ...earlier] = items;
  if (!latest) return <Empty />;
  return (
    <>
      <Latest items={items} item={latest} />
      {earlier.length > 0 && <Earlier items={earlier} />}
    </>
  );
}

export function ScorecardsScreen() {
  const { t } = useTranslation();
  const list = useQuery(scorecardsQuery());
  return (
    <PageBody>
      <PageHeader title={t("scorecards.title")} lead={t("scorecards.lead")} />
      {list.data ? (
        <List items={list.data} />
      ) : list.isError ? (
        <LoadFailed onRetry={() => void list.refetch()} retrying={list.isRefetching} />
      ) : (
        <Loading label={t("scorecards.loading")} className="gap-4">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-52 rounded-xl" />
        </Loading>
      )}
    </PageBody>
  );
}
