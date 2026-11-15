import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { PhotoStep, type CapturedPhoto } from "./PhotoStep";
import { ResultStep } from "./ResultStep";
import { VoiceStep } from "./VoiceStep";

type Stage =
  { name: "voice" } | { name: "photo" } | { name: "result"; photo: CapturedPhoto; match: boolean };

const STAGES = [
  { name: "voice", label: "identity.stepVoice" },
  { name: "photo", label: "identity.stepPhoto" },
  { name: "result", label: "identity.stepResult" },
] as const;

export function IdentityScreen() {
  const { t } = useTranslation();
  const [stage, setStage] = useState<Stage>({ name: "voice" });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">
        {t("identity.titleMain")} {t("identity.titleAccent")}
      </h1>
      <ol className="flex gap-4 text-sm">
        {STAGES.map((item) => (
          <li
            key={item.name}
            aria-current={item.name === stage.name ? "step" : undefined}
            className={cn(
              item.name === stage.name ? "font-medium text-primary" : "text-muted-foreground",
            )}
          >
            {t(item.label)}
          </li>
        ))}
      </ol>
      {stage.name === "voice" && <VoiceStep onSubmitted={() => setStage({ name: "photo" })} />}
      {stage.name === "photo" && (
        <PhotoStep onChecked={(photo, match) => setStage({ name: "result", photo, match })} />
      )}
      {stage.name === "result" && (
        <ResultStep
          photo={stage.photo}
          match={stage.match}
          onRetry={() => {
            URL.revokeObjectURL(stage.photo.url);
            setStage({ name: "photo" });
          }}
        />
      )}
    </div>
  );
}
