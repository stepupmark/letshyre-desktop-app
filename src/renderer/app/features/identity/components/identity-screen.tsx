import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { SetupStep } from "@/features/setup";
import { Fill, Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { identityProgressQuery } from "../queries/identity.queries";
import { useCheckedPhotoStore } from "../stores/checked-photo.store";
import { PhotoStep } from "./photo-step";
import { ResultStep } from "./result-step";
import { VoiceStep } from "./voice-step";

type Stage =
  | { name: "voice" }
  | { name: "photo" }
  | { name: "result"; result: PhotoResult; retryAt: number | null };

const STAGES = [
  { name: "voice", label: "identity.stepVoice" },
  { name: "photo", label: "identity.stepPhoto" },
  { name: "result", label: "identity.stepResult" },
] as const;

// Main already holds what was done, so a reload resumes where the candidate was.
const resumeAt = (progress: { voiceSubmitted: boolean; faceMatched: boolean }): Stage => {
  if (progress.faceMatched) {
    return {
      name: "result",
      result: { match: true, reason: null, attemptsLeft: 0, retryInSeconds: 0 },
      retryAt: null,
    };
  }
  return progress.voiceSubmitted ? { name: "photo" } : { name: "voice" };
};

export function IdentityScreen() {
  const { t } = useTranslation();
  const progress = useQuery(identityProgressQuery());
  const [chosen, setChosenState] = useState<Stage | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const setChosen = (next: Stage) => {
    // Retrying the photo is the one move backwards.
    setDirection(next.name === "photo" && chosen?.name === "result" ? -1 : 1);
    setChosenState(next);
  };
  const stage = chosen ?? (progress.data ? resumeAt(progress.data) : null);
  const checkedPhoto = useCheckedPhotoStore((state) => state.photo);
  const keepPhoto = useCheckedPhotoStore((state) => state.keep);

  if (!stage && progress.isPending) {
    return (
      <SetupStep title={t("identity.title")} status={t("identity.loading")} actions={null}>
        <Skeleton className="h-80 rounded-xl" />
      </SetupStep>
    );
  }
  const current = stage ?? { name: "voice" as const };

  const position = STAGES.findIndex((item) => item.name === current.name);
  const stageBar = (
    <ol className="grid grid-cols-3 gap-3" aria-label={t("identity.progressLabel")}>
      {STAGES.map((item, index) => (
        <li
          key={item.name}
          aria-current={index === position ? "step" : undefined}
          className="flex flex-col gap-2"
        >
          <Fill
            amount={index <= position ? 1 : 0}
            play={false}
            className="h-1 rounded-full bg-border"
            fillClassName="bg-primary"
          />
          <span
            className={cn(
              "text-sm",
              index === position ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {t(item.label)}
          </span>
        </li>
      ))}
    </ol>
  );

  return (
    <Swap id={current.name} direction={direction}>
      {current.name === "voice" && (
        <VoiceStep progress={stageBar} onSubmitted={() => setChosen({ name: "photo" })} />
      )}
      {current.name === "photo" && (
        <PhotoStep
          progress={stageBar}
          onChecked={(photo, result) => {
            keepPhoto(photo);
            setChosen({
              name: "result",
              result,
              retryAt: result.retryInSeconds ? Date.now() + result.retryInSeconds * 1000 : null,
            });
          }}
        />
      )}
      {current.name === "result" && (
        <ResultStep
          progress={stageBar}
          photo={checkedPhoto}
          result={current.result}
          retryAt={current.retryAt}
          onRetry={() => setChosen({ name: "photo" })}
        />
      )}
    </Swap>
  );
}
