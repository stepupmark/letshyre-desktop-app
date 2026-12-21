import { Check, Plus } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { MIN_SKILLS } from "@shared/setup/setup.schema";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type SkillsStageProps = {
  role: string;
  skills: string[];
  kept: string[];
  isBusy: boolean;
  onChange: (kept: string[]) => void;
};

export function SkillsStage({ role, skills, kept, isBusy, onChange }: SkillsStageProps) {
  const { t } = useTranslation();
  const floor = Math.min(MIN_SKILLS, skills.length);
  const floorId = useId();
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3.5">
        <SectionTitle id={titleId} size="label" className="wrap-anywhere">
          {t("role.skillsTitle", { role })}
        </SectionTitle>
        {skills.length > 0 && (
          <p role="status" className="text-sm text-muted-foreground tabular-nums">
            {t("role.skillsCount", { kept: kept.length, total: skills.length })}
          </p>
        )}
      </header>
      <div className="flex min-w-0 flex-col gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p id={floorId} className="text-pretty text-muted-foreground">
            {skills.length === 0 && t("role.noSkillsListed")}
            {skills.length > floor && t("role.skillsEditable", { min: floor })}
            {skills.length > 0 && skills.length === floor && t("role.skillsAllIncluded")}
          </p>
          {kept.length < skills.length && (
            <Button
              variant="ghost"
              size="sm"
              className="text-primary"
              disabled={isBusy}
              onClick={() => onChange(skills)}
            >
              {t("role.resetSkills")}
            </Button>
          )}
        </div>
        <ul className="flex flex-wrap gap-2 empty:hidden">
          {skills.map((skill) => {
            const isOn = kept.includes(skill);
            const atFloor = isOn && kept.length <= floor;
            return (
              <li key={skill}>
                <button
                  type="button"
                  aria-pressed={isOn}
                  disabled={isBusy || atFloor}
                  aria-describedby={atFloor ? floorId : undefined}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed",
                    isOn
                      ? "border-primary bg-brand-muted font-medium text-brand-text"
                      : "bg-background text-muted-foreground enabled:hover:border-primary enabled:hover:text-foreground",
                  )}
                  onClick={() =>
                    onChange(
                      isOn
                        ? kept.filter((each) => each !== skill)
                        : skills.filter((each) => each === skill || kept.includes(each)),
                    )
                  }
                >
                  {isOn ? (
                    <Check aria-hidden className="size-3.5" />
                  ) : (
                    <Plus aria-hidden className="size-3.5" />
                  )}
                  <span className="min-w-0 wrap-anywhere">{skill}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
