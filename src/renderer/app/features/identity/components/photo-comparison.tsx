import { useQuery } from "@tanstack/react-query";
import { RotateCcw, UserRound } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";
import { MatchMark } from "./match-mark";

type Side = "start" | "end";

function Portrait({
  caption,
  matched,
  side,
  play,
  className,
  children,
}: {
  caption: string;
  matched: boolean;
  side: Side;
  play: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  // Each photo comes in from its own side towards the middle.
  const towards = (side === "start" ? -1 : 1) * (i18n.dir() === "rtl" ? -1 : 1);
  return (
    <m.figure
      className={cn("row-span-2 grid grid-rows-subgrid gap-3", className)}
      initial={play ? { opacity: 0, x: towards * 12 } : false}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: duration.page, ease: easeOut }}
    >
      <div className="relative grid aspect-square w-56 place-items-center overflow-hidden rounded-xl border bg-muted short:w-40">
        {children}
        {matched && (
          <m.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-success ring-inset"
            initial={play ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: duration.slow, ease: easeOut, delay: 0.45 }}
          />
        )}
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </m.figure>
  );
}

// Two lines reach in from the photos and meet at the mark.
function Link({ match, play }: { match: boolean; play: boolean }) {
  return (
    <div className="relative col-start-2 row-start-1 grid w-24 place-items-center self-center short:w-16">
      {(["start", "end"] as const).map((side) => (
        <m.span
          key={side}
          aria-hidden
          className={cn(
            "absolute top-1/2 h-0.5 w-1/2 -translate-y-1/2",
            side === "start"
              ? "start-0 origin-[0%_50%] rtl:origin-[100%_50%]"
              : "end-0 origin-[100%_50%] rtl:origin-[0%_50%]",
            match ? "bg-success" : "bg-border",
          )}
          initial={play ? { scaleX: 0 } : false}
          animate={{ scaleX: 1 }}
          transition={{ duration: duration.slow, ease: easeOut, delay: 0.22 }}
        />
      ))}
      <MatchMark match={match} delay={play ? 0.4 : 0} className="relative size-10" />
    </div>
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
      <p className="text-sm text-pretty text-muted-foreground">
        {failed ? t("identity.profilePhotoFailed") : t("identity.profilePhotoNone")}
      </p>
      {failed && (
        <button
          type="button"
          onClick={() => void (photoUrl ? registered.refetch() : profile.refetch())}
          className="inline-flex min-h-6 items-center gap-1 rounded-md px-1 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          <RotateCcw aria-hidden className="size-3.5" />
          {t("identity.reloadPhoto")}
        </button>
      )}
    </div>
  );
}

// The registered and live photos side by side, joined by the outcome.
export function PhotoComparison({
  photo,
  match,
  play,
}: {
  photo: CapturedPhoto | null;
  match: boolean;
  play: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-rows-[auto_auto] items-center gap-y-3">
      <Portrait
        caption={t("identity.registered")}
        matched={match && Boolean(photo)}
        side="start"
        play={play}
      >
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <>
          <Link match={match} play={play} />
          <Portrait
            caption={t("identity.liveCapture")}
            matched={match}
            side="end"
            play={play}
            className="col-start-3 row-start-1"
          >
            <Shot src={photo.url} alt={t("identity.altLiveCapture")} />
          </Portrait>
        </>
      )}
    </div>
  );
}
