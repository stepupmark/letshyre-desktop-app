import { Check, Plus } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { MIN_SKILLS } from "@shared/setup/setup.schema";
import { cn } from "@/lib/cn";

type SkillsStageProps = {
  skills: string[];
  kept: string[];
  isBusy: boolean;
  onChange: (kept: string[]) => void;
};

// The skills the interview covers. The candidate may switch some off, keeping at least a few.
export function SkillsStage({ skills, kept, isBusy, onChange }: SkillsStageProps) {
  const { t } = useTranslation();
  const floor = Math.min(MIN_SKILLS, skills.length);
  const floorId = useId();

  if (skills.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("role.noSkillsListed")}</p>;
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p id={floorId} className="text-pretty text-muted-foreground">
          {skills.length > floor && t("role.skillsEditable", { min: floor })}
        </p>
        <p className="font-medium tabular-nums">
          {t("role.skillsCount", { kept: kept.length, total: skills.length })}
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {skills.map((skill) => {
          const isOn = kept.includes(skill);
          const atFloor = isOn && kept.length <= floor;
          const Icon = isOn ? Check : Plus;
          return (
            <li key={skill}>
              <button
                type="button"
                aria-pressed={isOn}
                disabled={isBusy || atFloor}
                aria-describedby={atFloor && skills.length > floor ? floorId : undefined}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed",
                  isOn
                    ? "border-primary bg-accent text-accent-foreground"
                    : "border-dashed text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                onClick={() =>
                  onChange(
                    isOn
                      ? kept.filter((each) => each !== skill)
                      : skills.filter((each) => each === skill || kept.includes(each)),
                  )
                }
              >
                <Icon aria-hidden className="size-3.5" />
                {skill}
              </button>
            </li>
          );
        })}
      </ul>
      {kept.length < skills.length && (
        <button
          type="button"
          className="self-start rounded-sm text-sm font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
          onClick={() => onChange(skills)}
        >
          {t("role.resetSkills")}
        </button>
      )}
    </section>
  );
}
