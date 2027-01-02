import { Camera, Glasses, Mic, Pause, Play, ScanFace, SunDim, type LucideIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PhotoResult } from "@shared/setup/setup.schema";
import { SetupBackButton, SetupContinue, SetupStep, useAdvance } from "@/features/setup";
import { IconTile } from "@/components/icon-tile";
import { useFirstTime } from "@/components/motion";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { formatClock } from "@/lib/format-clock";
import { useCountdown } from "@/lib/use-countdown";
import type { CapturedPhoto, Recording } from "../stores/identity-takes.store";
import { PhotoComparison } from "./photo-comparison";
import { RetakeVerifiedDialog } from "./retake-verified-dialog";

const TIPS = [
  { key: "light", note: "lightNote", icon: SunDim },
  { key: "uncovered", note: "uncoveredNote", icon: Glasses },
  { key: "centred", note: "centredNote", icon: ScanFace },
] as const;

type RowProps = {
  icon: LucideIcon;
  tone: "brand" | "success";
  title: string;
  note: string;
  children?: ReactNode;
};

function Row({ icon, tone, title, note, children }: RowProps) {
  return (
    <li className="flex flex-1 items-center gap-3.5 border-t px-6 py-4 first:border-t-0">
      <IconTile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      {children}
    </li>
  );
}

function ListenButton({ url }: { url: string }) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const Icon = playing ? Pause : Play;
  return (
    <>
      <audio
        ref={audio}
        src={url}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <Button
        variant="outline"
        className="h-8.5 px-3.5"
        onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
      >
        <Icon aria-hidden />
        {t(playing ? "identity.pause" : "identity.listen")}
      </Button>
    </>
  );
}

// `photo` is null when the match came from before the app was last opened.
type ResultStepProps = {
  photo: CapturedPhoto | null;
  voice: Recording | null;
  result: PhotoResult;
  retryAt: number | null;
  enter: -1 | 0 | 1;
  onRetry: () => void;
  onBack: () => void;
};

export function ResultStep({
  photo,
  voice,
  result,
  retryAt,
  enter,
  onRetry,
  onBack,
}: ResultStepProps) {
  const { t } = useTranslation();
  const [askRetake, setAskRetake] = useState(false);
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
      enter={enter}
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
      actions={<SetupContinue pending={isPending} disabled={!match} onClick={() => advance()} />}
    >
      <Panel className="grid md:grid-cols-[auto_minmax(0,1fr)]">
        <PhotoComparison photo={photo} match={match} play={play} />
        <div className="flex flex-col max-md:border-t md:border-s">
          <ul className="flex flex-1 flex-col">
            {match ? (
              <>
                <Row
                  icon={ScanFace}
                  tone="success"
                  title={t("identity.photoRow")}
                  note={t("identity.photoMatched")}
                >
                  <Button
                    variant="outline"
                    className="h-8.5 px-3.5"
                    disabled={isPending}
                    onClick={() => setAskRetake(true)}
                  >
                    {t("identity.retake")}
                  </Button>
                </Row>
                <Row
                  icon={Mic}
                  tone="success"
                  title={t("identity.voiceRow")}
                  note={t("identity.voiceSaved")}
                >
                  {voice && <ListenButton url={voice.url} />}
                </Row>
              </>
            ) : (
              TIPS.map(({ key, note, icon }) => (
                <Row
                  key={key}
                  icon={icon}
                  tone="brand"
                  title={t(`identity.tips.${key}`)}
                  note={t(`identity.tips.${note}`)}
                />
              ))
            )}
          </ul>
          {!match && (
            <div className="border-t px-6 py-4">
              <Button
                disabled={wait > 0}
                className="h-12 w-full press gap-2.5 text-base [&_svg]:size-5"
                onClick={onRetry}
              >
                <Camera aria-hidden />
                {t("identity.retakePhoto")}
              </Button>
            </div>
          )}
        </div>
      </Panel>
      <RetakeVerifiedDialog
        open={askRetake}
        onKeep={() => setAskRetake(false)}
        onRetake={onRetry}
      />
    </SetupStep>
  );
}
