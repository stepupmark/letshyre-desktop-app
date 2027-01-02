import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { MatchMark } from "./match-mark";
import { RegisteredPhoto } from "./registered-photo";

type PortraitProps = {
  caption: string;
  // Which way the photo comes from to meet the other: -1 left, 1 right. 0 stays put.
  from: -1 | 0 | 1;
  large: boolean;
  mark?: ReactNode;
  children: ReactNode;
};

const TRAVEL = 12;

function Portrait({ caption, from, large, mark, children }: PortraitProps) {
  return (
    <m.figure
      className={cn("w-45 min-w-0 cramped:w-28", large && "w-55 short:w-45")}
      initial={from ? { x: from * TRAVEL } : false}
      animate={{ x: 0 }}
      transition={{ duration: duration.photosMeet, ease: easeOut }}
    >
      <div className="relative">
        <div
          className={cn(
            "relative h-54 w-full overflow-hidden rounded-lg bg-muted cramped:h-32",
            large && "h-67.5 short:h-54",
          )}
        >
          {children}
        </div>
        {mark && <span className="absolute -start-2.5 top-1/2 -translate-1/2">{mark}</span>}
      </div>
      <figcaption className="mt-2.5 text-center text-sm text-muted-foreground">
        {caption}
      </figcaption>
    </m.figure>
  );
}

type PhotoComparisonProps = { photo: CapturedPhoto | null; match: boolean; play: boolean };

export function PhotoComparison({ photo, match, play }: PhotoComparisonProps) {
  const { t } = useTranslation();
  const meet = play && match && photo !== null;
  return (
    <div dir="ltr" className="flex justify-center gap-5 p-6">
      <Portrait caption={t("identity.registered")} from={meet ? -1 : 0} large={match}>
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <Portrait
          caption={t("identity.liveCapture")}
          from={meet ? 1 : 0}
          large={match}
          mark={<MatchMark match={match} play={play} />}
        >
          <img
            src={photo.url}
            alt={t("identity.altLiveCapture")}
            className="absolute inset-0 size-full object-cover"
          />
        </Portrait>
      )}
    </div>
  );
}
