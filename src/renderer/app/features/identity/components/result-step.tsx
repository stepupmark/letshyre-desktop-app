import { Glasses, ScanFace, SunDim } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import {
  SetupAction,
  SetupBackButton,
  SetupContinue,
  SetupStep,
  useAdvance,
} from "@/features/setup";
import { useFirstTime } from "@/components/motion";
import { SectionTitle } from "@/components/section-title";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { PhotoComparison } from "./photo-comparison";

const TIPS = [
  { key: "light", icon: SunDim },
  { key: "uncovered", icon: Glasses },
  { key: "centred", icon: ScanFace },
] as const;

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  photo: CapturedPhoto | null;
  result: PhotoResult;
  retryAt: number | null;
  onRetry: () => void;
  onBack: () => void;
};

export function ResultStep({ photo, result, retryAt, onRetry, onBack }: ResultStepProps) {
  const { t } = useTranslation();
  const tipsId = useId();
  const { advance, refusalKey, isPending } = useAdvance("role");
  const { match, reason, attemptsLeft } = result;
  const wait = useCountdown(retryAt);
  // The reveal plays once for each new photo, not on every return to this step.
  const play = useFirstTime(`identity-result:${photo?.url ?? "kept"}`);

  const lead = match
    ? photo
      ? t("identity.matchedLead")
      : t("identity.alreadyVerified")
    : reason
      ? t(`identity.reason.${reason}`)
      : t("identity.noMatchMessage");

  return (
    <SetupStep
      title={match ? t("identity.identityVerified") : t("identity.verificationFailed")}
      lead={<span role="status">{lead}</span>}
      stage={<PhotoComparison photo={photo} match={match} play={play} />}
      error={refusalKey && t(refusalKey)}
      back={
        <SetupBackButton
          label={t("identity.stepPhoto")}
          onClick={onBack}
          disabled={isPending || wait > 0}
        />
      }
      status={
        match
          ? null
          : wait > 0
            ? t("identity.retryIn", { time: formatClock(wait * 1000) })
            : attemptsLeft > 0
              ? t("identity.attemptsLeft", { count: attemptsLeft })
              : t("identity.retryReady")
      }
      actions={
        match ? (
          <SetupContinue pending={isPending} onClick={() => advance()} />
        ) : (
          <SetupAction disabled={wait > 0} onClick={onRetry}>
            {t("identity.retakePhoto")}
          </SetupAction>
        )
      }
    >
      {!match && (
        <section aria-labelledby={tipsId} className="flex flex-col gap-3">
          <SectionTitle id={tipsId} size="label">
            {t("identity.tipsTitle")}
          </SectionTitle>
          <ul className="divide-y border-y">
            {TIPS.map(({ key, icon: Icon }) => (
              <li key={key} className="flex items-center gap-3 py-4 short:py-3">
                <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                {t(`identity.tips.${key}`)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </SetupStep>
  );
}
