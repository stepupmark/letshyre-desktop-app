import { Check, Plus } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { MIN_SKILLS } from "@shared/setup/setup.schema";
import { SectionTitle } from "@/components/section-title";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";

type SkillPickerProps = {
  role: string;
  skills: string[];
  kept: string[];
  isBusy: boolean;
  onChange: (kept: string[]) => void;
};

export function SkillPicker({ role, skills, kept, isBusy, onChange }: SkillPickerProps) {
  const { t } = useTranslation();
  const floor = Math.min(MIN_SKILLS, skills.length);
  const floorId = useId();
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <SectionTitle id={titleId} size="label" className="min-w-0 wrap-anywhere">
          {t("role.skillsTitle", { role })}
        </SectionTitle>
        {skills.length > 0 && (
          <p role="status" className="font-figures text-sm text-muted-foreground">
            {t("role.skillsCount", { kept: kept.length, total: skills.length })}
          </p>
        )}
      </header>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm">
        <p id={floorId} className="text-muted-foreground">
          {skills.length === 0 && t("role.noSkillsListed")}
          {skills.length > floor && t("role.skillsEditable", { min: floor })}
          {skills.length > 0 && skills.length === floor && t("role.skillsAllIncluded")}
        </p>
        {kept.length < skills.length && (
          <Button
            variant="link"
            className="px-0"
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
              <Toggle
                variant="outline"
                pressed={isOn}
                disabled={isBusy || atFloor}
                aria-describedby={atFloor ? floorId : undefined}
                className="h-auto min-h-9 px-3 py-1.5 text-start whitespace-normal text-muted-foreground disabled:opacity-100 aria-pressed:border-primary aria-pressed:bg-brand-muted aria-pressed:text-foreground"
                onPressedChange={(on) =>
                  onChange(
                    on
                      ? skills.filter((each) => each === skill || kept.includes(each))
                      : kept.filter((each) => each !== skill),
                  )
                }
              >
                {isOn ? <Check aria-hidden className="text-primary" /> : <Plus aria-hidden />}
                <span className="min-w-0 wrap-anywhere">{skill}</span>
              </Toggle>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
