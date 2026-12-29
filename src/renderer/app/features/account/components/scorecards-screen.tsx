import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { ScorecardItem } from "@shared/scorecard/scorecard.schema";
import { Loading } from "@/components/loading";
import { Panel } from "@/components/panel";
import { SectionTitle } from "@/components/section-title";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { scorecardsQuery } from "../queries/account.queries";
import { dateOf, sinceOf } from "../lib/format";
import { CardLink } from "./card-link";
import { InterviewsUsed } from "./interviews-used";
import { PageBody } from "./page-body";
import { LoadFailed, PageHeader } from "./page-state";

const SKILLS_SHOWN = 4;

function Latest({ item }: { item: ScorecardItem }) {
  const { t } = useTranslation();
  const date = dateOf(item.takenAt);
  const more = item.skills.length - SKILLS_SHOWN;
  return (
    <Panel aria-labelledby="latest" className="flex flex-col gap-5 p-6 short:gap-4 short:p-5">
      <div className="flex flex-col gap-1">
        <p className="text-note font-medium text-muted-foreground">{t("scorecards.latest")}</p>
        <SectionTitle id="latest" className="first-letter:uppercase">
          {item.role ?? t("scorecards.interview")}
        </SectionTitle>
        {date && (
          <p className="text-sm text-muted-foreground">
            {date} · {sinceOf(item.takenAt)}
          </p>
        )}
      </div>
      {item.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {item.skills.slice(0, SKILLS_SHOWN).map((skill) => (
            <li key={skill}>
              <Badge variant="outline">{skill}</Badge>
            </li>
          ))}
          {more > 0 && (
            <li>
              <Badge variant="ghost" className="text-muted-foreground">
                {t("scorecards.moreSkills", { count: more })}
              </Badge>
            </li>
          )}
        </ul>
      )}
      <div className="border-t pt-4">
        <CardLink
          item={item}
          data-slot="button"
          className={cn(buttonVariants(), "group h-10 press px-4")}
        >
          {t("scorecards.open")}
          <ArrowRight
            aria-hidden
            className="transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
          />
        </CardLink>
      </div>
    </Panel>
  );
}

function Earlier({ items }: { items: ScorecardItem[] }) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="earlier" className="flex flex-col gap-3">
      <SectionTitle id="earlier">{t("scorecards.earlier")}</SectionTitle>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {items.map((item) => (
          <li key={item.id}>
            <CardLink
              item={item}
              className="group flex min-h-14 items-center gap-4 px-5 py-3 text-sm transition-colors outline-none hover:bg-subtle focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
              <span className="min-w-0 flex-1 truncate font-medium first-letter:uppercase">
                {item.role ?? t("scorecards.interview")}
              </span>
              <span className="w-28 shrink-0 font-figures text-muted-foreground">
                {dateOf(item.takenAt) ?? t("scorecards.noDate")}
              </span>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
              />
            </CardLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NoScorecards() {
  const { t } = useTranslation();
  return (
    <Empty className="border bg-card py-12">
      <EmptyHeader>
        <EmptyTitle>{t("scorecards.emptyTitle")}</EmptyTitle>
        <EmptyDescription>{t("scorecards.emptyBody")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link
          to="/dashboard"
          data-slot="button"
          className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}
        >
          {t("scorecards.emptyAction")}
        </Link>
      </EmptyContent>
    </Empty>
  );
}

function List({ items }: { items: ScorecardItem[] }) {
  const [latest, ...earlier] = items;
  if (!latest) return <NoScorecards />;
  return (
    <div className="flex flex-col gap-10 short:gap-6">
      <Latest item={latest} />
      {earlier.length > 0 && <Earlier items={earlier} />}
    </div>
  );
}

export function ScorecardsScreen() {
  const { t } = useTranslation();
  const list = useQuery(scorecardsQuery());
  return (
    <PageBody className="gap-6">
      <PageHeader
        title={t("scorecards.title")}
        lead={t("scorecards.lead")}
        aside={<InterviewsUsed />}
      />
      {list.data ? (
        <List items={list.data} />
      ) : list.isError ? (
        <LoadFailed onRetry={() => void list.refetch()} retrying={list.isRefetching} />
      ) : (
        <Loading label={t("scorecards.loading")} className="gap-10">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </Loading>
      )}
    </PageBody>
  );
}
