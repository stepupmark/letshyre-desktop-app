import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  PHOTO_ATTEMPTS,
  type IdentityProgress,
  type PhotoResult,
} from "@shared/setup/setup.schema";
import { SetupStep, useIdentityStageStore } from "@/features/setup";
import { Swap } from "@/components/motion";
import { Skeleton } from "@/components/ui/skeleton";
import { identityKeys, identityProgressQuery } from "../queries/identity.queries";
import { useIdentityTakesStore } from "../stores/identity-takes.store";
import { PhotoStep } from "./photo-step";
import { ResultStep } from "./result-step";
import { VoiceStep } from "./voice-step";

type Stage =
  | { name: "voice" }
  | { name: "photo" }
  | { name: "result"; result: PhotoResult; retryAt: number | null };

const ORDER: Stage["name"][] = ["voice", "photo", "result"];

const MATCHED: Stage = {
  name: "result",
  result: { match: true, reason: null, attemptsLeft: 0, retryInSeconds: 0 },
  retryAt: null,
};

// Main already holds what was done, so a reload resumes where the candidate was.
const resumeAt = (progress: IdentityProgress): Stage => {
  if (progress.faceMatched) return MATCHED;
  return progress.voiceSubmitted ? { name: "photo" } : { name: "voice" };
};

export function IdentityScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const progress = useQuery(identityProgressQuery());
  const [chosen, setChosenState] = useState<Stage | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const stage = chosen ?? (progress.data ? resumeAt(progress.data) : null);
  const stageName = stage?.name ?? null;
  const setStage = useIdentityStageStore((state) => state.setStage);
  useEffect(() => setStage(stageName), [setStage, stageName]);
  useEffect(() => () => setStage(null), [setStage]);
  const setChosen = (next: Stage) => {
    setDirection(stage && ORDER.indexOf(next.name) < ORDER.indexOf(stage.name) ? -1 : 1);
    setChosenState(next);
  };

  const { voice, photo, keepVoice, keepPhoto } = useIdentityTakesStore();
  // A take is offered again only while main still holds it as accepted.
  const keptVoice = progress.data?.voiceSubmitted ? voice : null;
  const keptPhoto = progress.data?.faceMatched ? photo : null;
  const retryInSeconds = progress.data?.retryInSeconds ?? 0;
  const retryAt = retryInSeconds > 0 ? progress.dataUpdatedAt + retryInSeconds * 1000 : null;
  const record = (change: Partial<IdentityProgress>) =>
    queryClient.setQueryData(identityKeys.progress(), (old: IdentityProgress | undefined) =>
      old ? { ...old, ...change } : old,
    );

  if (!stage && progress.isPending) {
    return (
      <SetupStep title={t("identity.title")} status={t("identity.loading")} actions={null}>
        <Skeleton className="h-80 rounded-xl" />
      </SetupStep>
    );
  }
  const current = stage ?? { name: "voice" as const };

  return (
    <Swap id={current.name} direction={direction} className="flex flex-1 flex-col">
      {current.name === "voice" && (
        <VoiceStep
          kept={keptVoice}
          onSubmitted={(recording) => {
            keepVoice(recording);
            record({ voiceSubmitted: true });
            setChosen({ name: "photo" });
          }}
        />
      )}
      {current.name === "photo" && (
        <PhotoStep
          kept={keptPhoto}
          retryAt={retryAt}
          attemptsLeft={progress.data?.attemptsLeft ?? PHOTO_ATTEMPTS}
          onBack={() => setChosen({ name: "voice" })}
          onKept={() => setChosen(MATCHED)}
          onChecked={(checked, result) => {
            keepPhoto(checked);
            record({
              faceMatched: result.match,
              attemptsLeft: result.attemptsLeft,
              retryInSeconds: result.retryInSeconds,
            });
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
          photo={photo}
          result={current.result}
          retryAt={current.retryAt}
          onRetry={() => setChosen({ name: "photo" })}
          onBack={() => setChosen({ name: "photo" })}
        />
      )}
    </Swap>
  );
}
