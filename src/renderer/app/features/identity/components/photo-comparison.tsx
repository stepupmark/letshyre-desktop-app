import { useQuery } from "@tanstack/react-query";
import { RotateCcw, UserRound } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { MatchMark } from "./match-mark";

type PortraitProps = {
  caption: string;
  // Which way the photo comes from to meet the other: -1 left, 1 right. 0 stays put.
  from: -1 | 0 | 1;
  className?: string;
  children: ReactNode;
};

const TRAVEL = 12;

function Portrait({ caption, from, className, children }: PortraitProps) {
  return (
    <m.figure
      className="flex min-w-0 flex-1 flex-col gap-3"
      initial={from ? { x: from * TRAVEL } : false}
      animate={{ x: 0 }}
      transition={{ duration: duration.photosMeet, ease: easeOut }}
    >
      <div
        className={cn(
          "relative grid aspect-3/4 w-full place-items-center overflow-hidden rounded-xl bg-card cramped:aspect-square",
          className,
        )}
      >
        {children}
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </m.figure>
  );
}

function Shot({ src, alt }: { src: string; alt: string }) {
  return (
    <m.img
      src={src}
      alt={alt}
      className="absolute inset-0 size-full object-cover"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.base, ease: easeOut }}
    />
  );
}

function RegisteredPhoto() {
  const { t } = useTranslation();
  const profile = useQuery(profileQuery());
  const photoUrl = profile.data?.photoUrl;
  // Main fetches only the URL the profile gave it, so the photo waits for the profile.
  const registered = useQuery({ ...profilePhotoQuery(), enabled: Boolean(photoUrl) });

  if (registered.data) return <Shot src={registered.data} alt={t("identity.altRegistered")} />;
  if (profile.isPending || (photoUrl && registered.isFetching)) {
    return (
      <>
        <Skeleton className="absolute inset-0 rounded-none" />
        <span className="sr-only" role="status">
          {t("identity.profilePhotoLoading")}
        </span>
      </>
    );
  }
  const failed = Boolean(photoUrl) || profile.isError;
  return (
    <div className="flex flex-col items-center gap-2 px-4 text-center">
      <UserRound aria-hidden className="size-10 text-faint-foreground" strokeWidth={1.5} />
      <p className="text-sm text-muted-foreground">
        {failed ? t("identity.profilePhotoFailed") : t("identity.profilePhotoNone")}
      </p>
      {failed && (
        <Button
          variant="link"
          onClick={() => void (photoUrl ? registered.refetch() : profile.refetch())}
        >
          <RotateCcw aria-hidden />
          {t("identity.reloadPhoto")}
        </Button>
      )}
    </div>
  );
}

type PhotoComparisonProps = { photo: CapturedPhoto | null; match: boolean; play: boolean };

// A match joins the two photos into one picture; a miss leaves them apart.
export function PhotoComparison({ photo, match, play }: PhotoComparisonProps) {
  const { t } = useTranslation();
  const meet = play && match && photo !== null;
  return (
    <div
      dir="ltr"
      className={cn(
        "relative flex w-full max-w-56 justify-center md:not-cramped:max-w-md cramped:max-w-32",
        !match && "gap-6",
      )}
    >
      <Portrait
        caption={t("identity.registered")}
        from={meet ? -1 : 0}
        className={cn(match && photo && "rounded-e-none")}
      >
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <Portrait
          caption={t("identity.liveCapture")}
          from={meet ? 1 : 0}
          className={cn(match && "rounded-s-none")}
        >
          <Shot src={photo.url} alt={t("identity.altLiveCapture")} />
        </Portrait>
      )}
      <span className="absolute start-1/2 bottom-8 -translate-x-1/2 translate-y-1/2 pb-6">
        <MatchMark match={match} play={play} />
      </span>
    </div>
  );
}
