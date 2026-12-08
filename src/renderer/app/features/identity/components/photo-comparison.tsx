import { useQuery } from "@tanstack/react-query";
import { RotateCcw, UserRound, X } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { CheckDraw } from "@/components/motion";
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

// A line from each photo to the verdict: drawn when they match, broken when they don't.
function Link({ side, match }: { side: "start" | "end"; match: boolean }) {
  return (
    <m.span
      className={cn(
        "h-0.5 w-5 rounded-full",
        side === "start" ? "ltr:origin-left rtl:origin-right" : "ltr:origin-right rtl:origin-left",
        match ? "bg-success" : "bg-destructive/40",
      )}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: match ? 1 : 0.55 }}
      transition={{ duration: duration.slow, ease: easeOut, delay: 0.2 }}
    />
  );
}

function Verdict({ match }: { match: boolean }) {
  return (
    <div aria-hidden className="flex items-center">
      <Link side="start" match={match} />
      <m.span
        className={cn(
          "grid size-10 place-items-center rounded-full",
          match
            ? "bg-success text-on-media"
            : "border-2 border-destructive/40 bg-card text-destructive",
        )}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={
          match
            ? { ...successSpring, delay: 0.4 }
            : { duration: duration.slow, ease: easeOut, delay: 0.4 }
        }
      >
        {match ? <CheckDraw className="size-5" delay={0.5} /> : <X className="size-5" />}
      </m.span>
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
        "mx-auto grid w-full grid-rows-[auto_auto] items-center gap-x-3 gap-y-1.5 px-6 py-4",
        photo
          ? "max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@media(max-height:44rem)]:max-w-[26rem]"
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
