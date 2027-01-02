import { Check } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { MIN_SKILLS } from "@shared/setup/setup.schema";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { SkillNames } from "./skill-names";

type SkillPickerProps = {
  skills: string[];
  kept: string[];
  isBusy: boolean;
  onChange: (kept: string[]) => void;
};

export function SkillPicker({ skills, kept, isBusy, onChange }: SkillPickerProps) {
  const { t } = useTranslation();
  const floor = Math.min(MIN_SKILLS, skills.length);
  const floorId = useId();
  const titleId = useId();

  if (skills.length > 0 && skills.length === floor) {
    return (
      <section aria-labelledby={titleId} className="border-t pt-4.5 text-sm">
        <h3 id={titleId} className="mb-1 text-muted-foreground">
          {t("role.askedAbout")}
        </h3>
        <SkillNames skills={skills} />
      </section>
    );
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 border-t pt-4.5 text-sm">
      <header className="flex min-h-6 flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 id={titleId} className="font-medium">
          {t("role.skillsTitle")}
        </h3>
        {skills.length > 0 && (
          <p role="status" className="font-figures text-muted-foreground">
            {t("role.skillsCount", { kept: kept.length, total: skills.length })}
          </p>
        )}
        {kept.length < skills.length && (
          <Button
            variant="link"
            className="ms-auto h-auto p-0"
            disabled={isBusy}
            onClick={() => onChange(skills)}
          >
            {t("role.resetSkills")}
          </Button>
        )}
      </header>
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
                className="h-auto min-h-8.5 gap-2 px-3.5 py-1.5 text-start font-normal whitespace-normal disabled:opacity-100 aria-pressed:border-brand/40 aria-pressed:bg-brand-muted aria-pressed:text-brand-text"
                onPressedChange={(on) =>
                  onChange(
                    on
                      ? skills.filter((each) => each === skill || kept.includes(each))
                      : kept.filter((each) => each !== skill),
                  )
                }
              >
                {isOn && <Check aria-hidden />}
                <span className="min-w-0 wrap-anywhere">{skill}</span>
              </Toggle>
            </li>
          );
        })}
      </ul>
      <p id={floorId} className="text-note text-muted-foreground">
        {skills.length === 0 && t("role.noSkillsListed")}
        {skills.length > floor && t("role.skillsEditable", { min: floor })}
      </p>
    </section>
  );
}
