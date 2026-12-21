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
import { MatchMark, MatchPill } from "./match-mark";

type Side = "start" | "end";

// The two photos part from the middle, the live one a beat behind, as in the setup reference.
function Portrait({
  caption,
  side,
  play,
  children,
}: {
  caption: string;
  side: Side;
  play: boolean;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const from = (side === "start" ? 20 : -20) * (i18n.dir() === "rtl" ? -1 : 1);
  const delay = side === "start" ? 0 : 0.085;
  return (
    <m.figure
      className="flex w-full max-w-84 min-w-0 flex-col items-center gap-2.5 short:max-w-64"
      initial={play ? { opacity: 0, x: from, scale: 0.975 } : false}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={{
        opacity: { duration: 0.4, ease: easeOut, delay },
        default: { duration: 0.48, ease: easeOut, delay },
      }}
    >
      <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-xl border bg-subtle">
        {children}
      </div>
      <figcaption className="text-[0.78rem] font-medium text-muted-foreground">
        {caption}
      </figcaption>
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
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-6",
        photo && "sm:flex-row sm:gap-12",
      )}
    >
      {!photo && <MatchPill match={match} play={play} />}
      <Portrait caption={t("identity.registered")} side="start" play={play}>
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <>
          <div className="flex shrink-0 flex-col items-center gap-2.5 sm:-mt-6">
            <MatchMark match={match} play={play} />
            <MatchPill match={match} play={play} />
          </div>
          <Portrait caption={t("identity.liveCapture")} side="end" play={play}>
            <Shot src={photo.url} alt={t("identity.altLiveCapture")} />
          </Portrait>
        </>
      )}
    </div>
  );
}
