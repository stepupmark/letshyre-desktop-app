import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { bandOf, type ScorecardItem } from "@shared/scorecard/scorecard.schema";
import { profileQuery } from "@/features/profile";
import { BAND_SOLID, BAND_TEXT } from "@/lib/bands";
import { Reveal, RevealItem, useFirstTime } from "@/components/ui/motion";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import { scorecardQuery, scorecardsQuery } from "../queries/account.queries";
import { dateOf, shortDateOf } from "../lib/format";
import { changeSince } from "../lib/history";
import { ScoreChange } from "./score-change";
import { Block, LoadFailed, PageHeader } from "./page-state";
import { MiniScale, ScoreScale } from "@/components/ui/score-scale";

const SKILLS = 5;
const HISTORY = 12;

const pathOf = (item: ScorecardItem) => `/scorecards/${encodeURIComponent(item.id)}`;

function usePrefetch() {
  const client = useQueryClient();
  return (item: ScorecardItem) => void client.query(scorecardQuery(item.id)).catch(() => undefined);
}

function Latest({ item }: { item: ScorecardItem }) {
  const { t } = useTranslation();
  const prefetch = usePrefetch();
  const date = dateOf(item.takenAt);
  const more = item.skills.length - SKILLS;

  return (
    <div className="flex min-w-0 flex-col gap-7 p-8">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight first-letter:uppercase">
          {item.role ?? t("scorecards.interview")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("scorecards.latest")}
          {date && <span className="tabular-nums">, {date}</span>}
        </p>
      </div>
      {item.score === null ? (
        <p className="text-sm text-muted-foreground">{t("scorecards.notScored")}</p>
      ) : (
        <ScoreScale score={item.score} />
      )}
      {item.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {item.skills.slice(0, SKILLS).map((skill) => (
            <li key={skill} className="rounded-md border px-2 py-0.5 text-xs">
              {skill}
            </li>
          ))}
          {more > 0 && (
            <li className="px-1 py-0.5 text-xs text-muted-foreground">
              {t("scorecards.more", { count: more })}
            </li>
          )}
        </ul>
      )}
      <Link
        to={pathOf(item)}
        onPointerEnter={() => prefetch(item)}
        onFocus={() => prefetch(item)}
        className="inline-flex h-10 items-center gap-1.5 self-start rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors outline-none hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("scorecards.open")}
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </div>
  );
}

// Oldest to newest, so it reads left to right as progress.
function History({ items }: { items: ScorecardItem[] }) {
  const { t } = useTranslation();
  const scored = items
    .filter((item) => item.score !== null)
    .slice(0, HISTORY)
    .toReversed();
  const grow = useFirstTime("history");
  const latest = items[0];
  const change = latest ? changeSince(items, latest.id) : null;
  if (scored.length < 2) return null;
  const first = shortDateOf(scored[0]?.takenAt ?? null);
  const last = shortDateOf(scored.at(-1)?.takenAt ?? null);

  return (
    <figure className="flex flex-col gap-4 border-t bg-muted/40 p-6 lg:border-s lg:border-t-0">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t("scorecards.history")}</span>
        {change && <ScoreChange change={change} className="text-sm" />}
      </figcaption>
      {/* The chart takes the height the card gives it, so the panel never looks half empty. */}
      <ol className="flex min-h-32 flex-1 items-end gap-2 border-b pt-5">
        {scored.map((item, i) => {
          const score = item.score ?? 0;
          const newest = i === scored.length - 1;
          return (
            <li key={item.id} className="flex h-full max-w-12 flex-1 items-end">
              {/* Each score sits on its own bar; the bars rise from the baseline, oldest first,
                  the first time they show. */}
              <span className="relative w-full" style={{ height: `${Math.max(4, score)}%` }}>
                <span
                  className={cn(
                    "absolute inset-x-0 -top-5 text-center text-xs tabular-nums",
                    newest ? "font-semibold" : "text-muted-foreground",
                  )}
                >
                  {score}
                </span>
                <m.span
                  className={cn(
                    "block size-full origin-bottom rounded-t-[3px]",
                    BAND_SOLID[bandOf(score)],
                    !newest && "opacity-45",
                  )}
                  initial={grow ? { scaleY: 0 } : false}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: duration.page, ease: easeOut, delay: 0.15 + i * 0.03 }}
                />
              </span>
              <span className="sr-only">{dateOf(item.takenAt) ?? t("scorecards.noDate")}</span>
            </li>
          );
        })}
      </ol>
      {first && last && (
        <div
          aria-hidden
          className="flex justify-between text-xs text-muted-foreground tabular-nums"
        >
          <span>{first}</span>
          <span>{last}</span>
        </div>
      )}
    </figure>
  );
}

function Rows({ items }: { items: ScorecardItem[] }) {
  const { t } = useTranslation();
  const prefetch = usePrefetch();
  return (
    <section aria-labelledby="earlier" className="flex flex-col gap-3">
      <h2 id="earlier" className="text-base font-semibold tracking-tight">
        {t("scorecards.earlier")}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {items.map((item) => {
          const band = item.score === null ? null : bandOf(item.score);
          return (
            <li key={item.id}>
              <Link
                to={pathOf(item)}
                onPointerEnter={() => prefetch(item)}
                onFocus={() => prefetch(item)}
                className="group grid grid-cols-[minmax(0,1fr)_7rem_10rem_1rem] items-center gap-6 px-5 py-4 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="truncate text-sm font-medium first-letter:uppercase">
                  {item.role ?? t("scorecards.interview")}
                </span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {dateOf(item.takenAt) ?? t("scorecards.noDate")}
                </span>
                <span className="flex items-center gap-3">
                  <MiniScale score={item.score} />
                  <span
                    className={cn(
                      "w-14 text-sm font-semibold tabular-nums",
                      band ? BAND_TEXT[band] : "text-muted-foreground",
                    )}
                  >
                    {item.score ?? "—"}
                    {band && <span className="sr-only">, {t(`scorecards.band.${band}`)}</span>}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Empty() {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-8">
      <h2 className="text-lg font-semibold tracking-tight">{t("scorecards.emptyTitle")}</h2>
      <p className="max-w-[52ch] text-sm text-pretty text-muted-foreground">
        {t("scorecards.emptyBody")}
      </p>
      <Link
        to="/dashboard"
        className="mt-2 inline-flex h-9 items-center rounded-md border bg-card px-3.5 text-sm font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("scorecards.emptyAction")}
      </Link>
    </section>
  );
}

export function ScorecardsScreen() {
  const { t } = useTranslation();
  const list = useQuery(scorecardsQuery());
  const attempts = useQuery(profileQuery()).data?.attempts;

  const body = (() => {
    if (list.data === undefined) {
      return list.isError ? (
        <LoadFailed onRetry={() => void list.refetch()} retrying={list.isRefetching} />
      ) : (
        <Block className="h-80" />
      );
    }
    const [latest, ...earlier] = list.data;
    if (!latest) return <Empty />;
    return (
      <Reveal id="scorecards" className="flex flex-col gap-8">
        <RevealItem
          as="section"
          aria-label={t("scorecards.latest")}
          className="grid overflow-hidden rounded-xl border bg-card lg:grid-cols-[minmax(0,1fr)_19rem]"
        >
          <Latest item={latest} />
          <History items={list.data} />
        </RevealItem>
        {earlier.length > 0 && (
          <RevealItem>
            <Rows items={earlier} />
          </RevealItem>
        )}
      </Reveal>
    );
  })();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("scorecards.title")}
        lead={t("scorecards.lead")}
        aside={
          attempts && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("account.attempts", { used: attempts.used, max: attempts.max })}
            </p>
          )
        }
      />
      {body}
    </div>
  );
}
