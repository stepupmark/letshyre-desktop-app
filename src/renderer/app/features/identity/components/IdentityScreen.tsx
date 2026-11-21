import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { cn } from "@/lib/cn";
import { identityProgressQuery } from "../api/identity.api";
import { PhotoStep, type CapturedPhoto } from "./PhotoStep";
import { ResultStep } from "./ResultStep";
import { VoiceStep } from "./VoiceStep";
import { PageTitle } from "@/components/ui/page-title";

type Stage =
  | { name: "voice" }
  | { name: "photo" }
  | { name: "result"; photo: CapturedPhoto | null; result: PhotoResult };

const STAGES = [
  { name: "voice", label: "identity.stepVoice" },
  { name: "photo", label: "identity.stepPhoto" },
  { name: "result", label: "identity.stepResult" },
] as const;

// Main already holds what was done, so a reload resumes where the candidate was.
const resumeAt = (progress: { voiceSubmitted: boolean; faceMatched: boolean }): Stage => {
  if (progress.faceMatched) {
    return { name: "result", photo: null, result: { match: true, reason: null, attemptsLeft: 0 } };
  }
  return progress.voiceSubmitted ? { name: "photo" } : { name: "voice" };
};

export function IdentityScreen() {
  const { t } = useTranslation();
  const progress = useQuery(identityProgressQuery());
  const [chosen, setChosen] = useState<Stage | null>(null);
  const stage = chosen ?? (progress.data ? resumeAt(progress.data) : null);

  const photoUrl = stage?.name === "result" ? (stage.photo?.url ?? null) : null;
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  // A failed progress read starts at the beginning; nothing is lost but a step's time.
  if (!stage && progress.isPending) return null;
  const current = stage ?? { name: "voice" as const };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>
        {t("identity.titleMain")} {t("identity.titleAccent")}
      </PageTitle>
      <ol className="flex gap-4 text-sm">
        {STAGES.map((item) => (
          <li
            key={item.name}
            aria-current={item.name === current.name ? "step" : undefined}
            className={cn(
              item.name === current.name ? "font-medium text-primary" : "text-muted-foreground",
            )}
          >
            {t(item.label)}
          </li>
        ))}
      </ol>
      {current.name === "voice" && <VoiceStep onSubmitted={() => setChosen({ name: "photo" })} />}
      {current.name === "photo" && (
        <PhotoStep onChecked={(photo, result) => setChosen({ name: "result", photo, result })} />
      )}
      {current.name === "result" && (
        <ResultStep
          photo={current.photo}
          result={current.result}
          onRetry={() => setChosen({ name: "photo" })}
        />
      )}
    </div>
  );
}
