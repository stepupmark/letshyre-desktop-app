import { useQuery } from "@tanstack/react-query";
import { RotateCcw, ScanFace, UserCheck, UserRound, UserX } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { duration, easeOut, successSpring } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";

// Each photo settles in from its own side, so the pair reads as two things being compared.
function Portrait({
  caption,
  from,
  matched,
  children,
}: {
  caption: string;
  from: -1 | 1;
  matched: boolean;
  children: ReactNode;
}) {
  return (
    <m.figure
      className="row-span-2 grid w-full grid-rows-subgrid gap-2"
      initial={{ opacity: 0, x: from * 12 * (isRtl() ? -1 : 1) }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: duration.slow, ease: easeOut }}
    >
      <div
        className={cn(
          "relative grid aspect-square place-items-center overflow-hidden rounded-xl border bg-muted transition-colors delay-500 duration-(--duration-slow)",
          matched && "border-success",
        )}
      >
        {children}
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </m.figure>
  );
}

const isRtl = () => document.documentElement.dir === "rtl";

function Shot({ src, alt }: { src: string; alt: string }) {
  return (
    <m.img
      src={src}
      alt={alt}
      className="absolute inset-0 size-full object-cover"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.slow, ease: easeOut }}
    />
  );
}

// When each beat of the comparison lands, in seconds after the photos appear.
const BEAT = { reach: 0.2, scan: 0.45, verdict: 0.95 } as const;

// A line from a photo to the scanner, with a dot carrying the photo across it. It takes the
// verdict's colour once the comparison is done.
function Link({ side, match }: { side: "start" | "end"; match: boolean }) {
  const inward = side === "start" ? 1 : -1;
  return (
    <span className="relative h-0.5 w-12 rounded-full bg-border">
      <m.span
        className={cn(
          "absolute inset-0 rounded-full",
          match ? "bg-success" : "bg-destructive-border",
        )}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: duration.slow, ease: easeOut, delay: BEAT.verdict }}
      />
      <m.span
        className="absolute inset-0"
        initial={{ x: `${-50 * inward * (isRtl() ? -1 : 1)}%`, opacity: 0 }}
        animate={{ x: `${50 * inward * (isRtl() ? -1 : 1)}%`, opacity: [0, 1, 1, 0] }}
        transition={{ duration: 0.4, ease: "easeInOut", delay: BEAT.reach }}
      >
        <span className="absolute start-1/2 top-1/2 -ms-1 -mt-1 size-2 rounded-full bg-brand" />
      </m.span>
    </span>
  );
}

// The scanner the two photos meet in: a beam passes over the face once, then it settles on
// the outcome.
function Verdict({ match }: { match: boolean }) {
  const Outcome = match ? UserCheck : UserX;
  return (
    <div aria-hidden className="flex items-center gap-2">
      <Link side="start" match={match} />
      <span className="relative grid size-16 place-items-center rounded-full border bg-card text-muted-foreground">
        <m.span
          className="absolute inset-0 grid place-items-center"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: duration.base, ease: easeOut, delay: BEAT.verdict }}
        >
          <ScanFace className="size-7" strokeWidth={1.75} />
        </m.span>
        <span className="absolute inset-3 overflow-hidden">
          <m.span
            className="absolute inset-x-0 top-0 h-0.5 rounded-full bg-brand"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: 38, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.45, ease: "easeInOut", delay: BEAT.scan }}
          />
        </span>
        <m.span
          className={cn(
            "absolute -inset-px grid place-items-center rounded-full border",
            match
              ? "border-success bg-success-muted text-success"
              : "border-destructive-border bg-destructive-muted text-destructive",
          )}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={
            match
              ? { ...successSpring, delay: BEAT.verdict }
              : { duration: duration.slow, ease: easeOut, delay: BEAT.verdict }
          }
        >
          <Outcome className="size-7" strokeWidth={1.75} />
        </m.span>
      </span>
      <Link side="end" match={match} />
    </div>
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

// The registered and live photos side by side, joined by the outcome of comparing them.
export function PhotoComparison({ photo, match }: { photo: CapturedPhoto | null; match: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "mx-auto grid w-full grid-rows-[auto_auto] items-center gap-x-4 gap-y-1.5 px-6 py-4",
        photo
          ? "max-w-[46rem] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@media(max-height:44rem)]:max-w-[32rem]"
          : "max-w-60 grid-cols-1",
      )}
    >
      <Portrait caption={t("identity.registered")} from={-1} matched={match && Boolean(photo)}>
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <>
          <Verdict match={match} />
          <Portrait caption={t("identity.liveCapture")} from={1} matched={match}>
            <Shot src={photo.url} alt={t("identity.altLiveCapture")} />
          </Portrait>
        </>
      )}
    </div>
  );
}
