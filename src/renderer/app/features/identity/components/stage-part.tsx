import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

const STAGES = [
  { name: "voice", label: "identity.stepVoice" },
  { name: "photo", label: "identity.stepPhoto" },
  { name: "result", label: "identity.stepResult" },
] as const;

export type StageName = (typeof STAGES)[number]["name"];

export const stageIndex = (name: StageName) => STAGES.findIndex((stage) => stage.name === name);

type StagePartProps = {
  current: StageName;
  // How the photo check came out, once there is a result.
  outcome: "matched" | "failed" | null;
};

// Which part of the identity check this is. The step bar above already shows the whole setup.
export function StagePart({ current, outcome }: StagePartProps) {
  const { t } = useTranslation();
  const position = stageIndex(current);

  return (
    <p className="mt-1 flex items-center gap-3 text-sm font-medium text-muted-foreground">
      <span aria-hidden className="flex gap-1">
        {STAGES.map(({ name }, index) => (
          <span
            key={name}
            className={cn(
              "h-1 w-5 rounded-full transition-colors duration-(--duration-base)",
              index < position || (index === position && outcome !== "failed")
                ? "bg-brand"
                : index === position
                  ? "bg-destructive"
                  : "bg-border",
            )}
          />
        ))}
      </span>
      {t("identity.part", {
        number: position + 1,
        total: STAGES.length,
        name: t(STAGES[position]?.label ?? "identity.stepVoice"),
      })}
    </p>
  );
}
