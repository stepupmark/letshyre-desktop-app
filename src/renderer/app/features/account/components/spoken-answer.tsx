import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AudioPlayer } from "@/components/audio-player";
import { Button } from "@/components/ui/button";
import { spokenAnswerQuery } from "../queries/account.queries";

// Loads only when asked for; the object URL is freed when it changes or unmounts.
export function SpokenAnswer({ id, index }: { id: string; index: number }) {
  const { t } = useTranslation();
  const [wanted, setWanted] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const audio = useQuery({ ...spokenAnswerQuery(id, index), enabled: wanted });
  const src = useMemo(
    () =>
      audio.data
        ? URL.createObjectURL(new Blob([audio.data.bytes], { type: audio.data.type }))
        : null,
    [audio.data],
  );
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );

  const failed = audio.isError || playbackFailed;

  if (src && !playbackFailed) {
    return (
      <AudioPlayer
        src={src}
        label={t("scorecard.playbackLabel")}
        autoPlay
        onError={() => setPlaybackFailed(true)}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        disabled={audio.isFetching}
        onClick={() => {
          if (!failed) return setWanted(true);
          setPlaybackFailed(false);
          void audio.refetch();
        }}
      >
        {audio.isFetching ? (
          <LoaderCircle aria-hidden className="animate-spin" />
        ) : (
          <Play aria-hidden className="fill-current" />
        )}
        {audio.isFetching
          ? t("scorecard.audioLoading")
          : failed
            ? t("account.retry")
            : t("scorecard.play")}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("scorecard.audioFailed")}
        </p>
      )}
    </div>
  );
}
