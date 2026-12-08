import { Camera, Check, Mic, ScanFace } from "lucide-react";
import { m } from "motion/react";
import { useTranslation } from "react-i18next";
import { CheckDraw } from "@/components/motion";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

const STAGES = [
  { name: "voice", label: "identity.stepVoice", Icon: Mic },
  { name: "photo", label: "identity.stepPhoto", Icon: Camera },
  { name: "result", label: "identity.stepResult", Icon: ScanFace },
] as const;

export type StageName = (typeof STAGES)[number]["name"];

export const stageIndex = (name: StageName) => STAGES.findIndex((stage) => stage.name === name);

type StageTrackProps = {
  current: StageName;
  // Where the candidate came from, so the highlight travels from there; null on first load.
  from: StageName | null;
  // How the photo check came out, once there is a result.
  outcome: "matched" | "failed" | null;
};

const isRtl = () => document.documentElement.dir === "rtl";

// The three parts of the identity check. Each stage mounts its own copy, so the highlight
// starts on the stage just left and slides across, which keeps the track feeling like one thing.
export function StageTrack({ current, from, outcome }: StageTrackProps) {
  const { t } = useTranslation();
  const position = stageIndex(current);
  const flip = isRtl() ? -1 : 1;
  const start = from === null ? position : stageIndex(from);

  return (
    <ol
      aria-label={t("identity.progressLabel")}
      className="relative grid grid-cols-3 rounded-xl border bg-muted p-1"
    >
      <m.span
        aria-hidden
        className="absolute inset-y-1 start-1 w-[calc((100%-0.5rem)/3)] rounded-lg border bg-card"
        initial={{ x: `${start * 100 * flip}%` }}
        animate={{ x: `${position * 100 * flip}%` }}
        transition={spring}
      />
      {STAGES.map(({ name, label, Icon }, index) => {
        const isResult = name === "result";
        const done = index < position || (isResult && outcome === "matched");
        const failed = isResult && outcome === "failed";
        const isCurrent = index === position && !done && !failed;
        // A stage finished just now draws its tick; one finished earlier shows it plainly.
        const justDone = done && from !== null && index === stageIndex(from) && index < position;
        return (
          <li
            key={name}
            aria-current={index === position ? "step" : undefined}
            className="relative flex items-center gap-2.5 px-3 py-1.5"
          >
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-(--duration-slow)",
                done && "bg-success text-on-media",
                isCurrent && "bg-primary text-primary-foreground",
                failed && "border border-destructive-border bg-destructive-muted text-destructive",
                !done && !isCurrent && !failed && "border bg-card text-muted-foreground",
              )}
            >
              {done ? (
                justDone ? (
                  <CheckDraw className="size-4" delay={0.15} />
                ) : (
                  <Check className="size-4" strokeWidth={2.5} />
                )
              ) : (
                <Icon className="size-3.5" />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span
                className={cn(
                  "truncate text-sm",
                  index === position ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {t(label)}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {done
                  ? t("identity.stage.done")
                  : failed
                    ? t("identity.stage.failed")
                    : isCurrent
                      ? t("identity.stage.current")
                      : t("identity.stage.next")}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
