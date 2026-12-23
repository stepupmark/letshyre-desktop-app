import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { bandOf, METRIC_KEYS, type ScoreBand } from "@shared/scorecard/scorecard.schema";
import { useFirstTime } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { BAND_SOFT, BAND_SOLID } from "@/lib/bands";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import type { ScoreReport } from "@/lib/score-report";

const ZONES: { band: ScoreBand; width: string }[] = [
  { band: "low", width: "40%" },
  { band: "partial", width: "30%" },
  { band: "strong", width: "30%" },
];

const TICKS = [0, 40, 70, 100];

// Spoken and written answers are scored, not marked right or wrong.
const isMarked = (key: ScoreReport["sections"][number]["key"]) =>
  key !== "audio" && key !== "typing";

const clamp = (score: number) => Math.min(100, Math.max(0, Math.round(score)));

type Overall = { score: number; play: boolean };

// Spans its track and slides by its own width, so only a transform moves.
function AtOverall({ overall, children }: { overall: Overall; children: ReactNode }) {
  return (
    <m.span
      className="absolute inset-0"
      initial={overall.play ? { x: "0%" } : false}
      animate={{ x: `${overall.score}%` }}
      transition={{ duration: duration.moment, ease: easeOut }}
    >
      {children}
    </m.span>
  );
}

function Row({
  label,
  note,
  children,
}: {
  label: ReactNode;
  note: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 @2xl:grid-cols-[10rem_minmax(0,1fr)_6.5rem]">
      {label}
      <div
        aria-hidden
        dir="ltr"
        className="relative order-last col-span-full @2xl:order-none @2xl:col-span-1"
      >
        {children}
      </div>
      {note}
    </div>
  );
}

function Track({ score, overall }: { score: number | null; overall: Overall | null }) {
  const gap = score !== null && overall ? score - overall.score : 0;
  return (
    <div className="relative h-8">
      <span className="absolute inset-x-0 top-1/2 h-px bg-brand/20" />
      {overall && (
        <AtOverall overall={overall}>
          <span className="absolute inset-y-0 -ms-px w-0.5 bg-foreground/70" />
        </AtOverall>
      )}
      {score !== null && overall && gap !== 0 && (
        <m.span
          className={cn(
            "absolute top-1/2 h-1 -translate-y-1/2",
            gap > 0 ? "origin-left bg-band-strong" : "origin-right bg-band-partial",
          )}
          style={{ left: `${Math.min(score, overall.score)}%`, width: `${Math.abs(gap)}%` }}
          initial={overall.play ? { scaleX: 0 } : false}
          animate={{ scaleX: 1 }}
          transition={{ duration: duration.page, ease: easeOut, delay: duration.moment }}
        />
      )}
      {score !== null && (
        <span
          className={cn(
            "absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-surface-tint",
            gap > 0 ? "bg-band-strong" : gap < 0 ? "bg-band-partial" : "bg-foreground",
          )}
          style={{ left: `${score}%` }}
        />
      )}
    </div>
  );
}

type Part = { key: string; label: string; score: number | null; note?: string | null };

function Parts({
  title,
  parts,
  overall,
}: {
  title: string;
  parts: Part[];
  overall: Overall | null;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Row
        label={
          <SectionTitle
            as="h3"
            size="label"
            className="col-span-full pt-3 @2xl:col-span-1 @2xl:pt-0"
          >
            {title}
          </SectionTitle>
        }
        note={null}
      >
        {overall && (
          <div className="hidden h-10 @2xl:block">
            <AtOverall overall={overall}>
              <span className="absolute inset-y-0 -ms-px w-0.5 bg-foreground/70" />
            </AtOverall>
          </div>
        )}
      </Row>
      <ul aria-label={title}>
        {parts.map(({ key, label, score, note }) => (
          <li key={key}>
            <Row
              label={<span className="text-sm">{label}</span>}
              note={
                <span className="flex items-baseline gap-2 font-figures text-sm">
                  {score === null ? (
                    <span className="text-muted-foreground">{t("scorecard.partNotScored")}</span>
                  ) : (
                    <span className="min-w-7 font-semibold">{score}</span>
                  )}
                  {note && <span className="text-muted-foreground">{note}</span>}
                </span>
              }
            >
              <Track score={score} overall={overall} />
            </Row>
          </li>
        ))}
      </ul>
    </>
  );
}

type ScoreRulerProps = Pick<ScoreReport, "score" | "sections" | "metrics"> & {
  animationId: string;
};

// One axis for the overall score and everything under it, so what pulled it up or down shows
// at a glance.
export function ScoreRuler({ score, sections, metrics, animationId }: ScoreRulerProps) {
  const { t } = useTranslation();
  const play = useFirstTime(`ruler:${animationId}`);
  const overall = score === null ? null : { score: clamp(score), play };
  const band = overall && bandOf(overall.score);
  const hasMetrics = METRIC_KEYS.some((key) => metrics[key] != null);
  const hasParts = sections.length > 0 || hasMetrics;
  if (!overall && !hasParts) return null;

  return (
    <div className="flex min-w-0 flex-col">
      {overall && (
        <Row
          label={<span className="text-sm font-medium">{t("scorecard.overall")}</span>}
          note={null}
        >
          <div className="relative mb-1 h-4 font-figures text-xs text-muted-foreground">
            {TICKS.map((tick) => (
              <span
                key={tick}
                className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
                style={{ left: `${tick}%` }}
              >
                {tick}
              </span>
            ))}
          </div>
          <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
            {ZONES.map((zone) => (
              <span
                key={zone.band}
                style={{ width: zone.width }}
                className={zone.band === band ? BAND_SOLID[zone.band] : BAND_SOFT[zone.band]}
              />
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 h-2.5">
            <AtOverall overall={overall}>
              <span className="absolute -top-1 -ms-0.5 h-5 w-1 rounded-full bg-foreground ring-2 ring-surface-tint" />
            </AtOverall>
          </div>
        </Row>
      )}
      {sections.length > 0 && (
        <Parts
          title={t("scorecard.types")}
          overall={overall}
          parts={sections.map((section) => ({
            key: section.key,
            label: t(`scorecard.section.${section.key}`),
            score: clamp(section.score),
            note: isMarked(section.key)
              ? t("scorecard.correctOf", { correct: section.correct, count: section.count })
              : null,
          }))}
        />
      )}
      {hasMetrics && (
        <Parts
          title={t("scorecard.communication")}
          overall={overall}
          parts={METRIC_KEYS.map((key) => {
            const value = metrics[key] ?? null;
            return {
              key,
              label: t(`scorecard.metrics.${key}`),
              score: value === null ? null : clamp(value),
            };
          })}
        />
      )}
      {overall && hasParts && (
        <p className="mt-3 text-sm text-muted-foreground">{t("scorecard.rulerNote")}</p>
      )}
    </div>
  );
}
