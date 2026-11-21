import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MIN_SKILLS } from "@shared/setup/setup.schema";
import { Button } from "@/components/ui/button";

type SkillsStageProps = {
  role: string;
  skills: string[];
  isBusy: boolean;
  onBack: () => void;
  onConfirm: (skills: string[]) => void;
};

// The skills the interview covers. The candidate may drop some, keeping at least a few.
export function SkillsStage({ role, skills, isBusy, onBack, onConfirm }: SkillsStageProps) {
  const { t } = useTranslation();
  const [kept, setKept] = useState(skills);
  const floor = Math.min(MIN_SKILLS, skills.length);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t("role.skillsTitle", { role })}</h2>
        <p className="text-sm text-muted-foreground">
          {t("role.skillsSub")} {skills.length > floor && t("role.skillsEditable", { min: floor })}
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {kept.map((skill) => (
          <li
            key={skill}
            className="flex items-center gap-1 rounded-md bg-accent py-0.5 ps-3 pe-0.5 text-sm text-accent-foreground"
          >
            {skill}
            <button
              type="button"
              disabled={isBusy || kept.length <= floor}
              aria-label={t("role.removeSkill", { skill })}
              className="grid size-6 place-items-center rounded hover:bg-background/60 disabled:opacity-40"
              onClick={() => setKept((current) => current.filter((each) => each !== skill))}
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {kept.length < skills.length && (
        <button
          type="button"
          className="self-start text-sm font-medium underline"
          onClick={() => setKept(skills)}
        >
          {t("role.resetSkills")}
        </button>
      )}
      <div className="flex justify-between gap-3">
        <Button variant="outline" disabled={isBusy} onClick={onBack}>
          {t("role.back")}
        </Button>
        <Button disabled={isBusy} onClick={() => onConfirm(kept)}>
          {t("languageSelection.continue")}
        </Button>
      </div>
    </div>
  );
}
