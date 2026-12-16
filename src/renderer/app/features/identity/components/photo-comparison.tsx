import { useQuery } from "@tanstack/react-query";
import { Equal, EqualNot, RotateCcw, UserRound } from "lucide-react";
import { m } from "motion/react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { duration, easeOut } from "@/lib/motion";
import type { CapturedPhoto } from "../stores/identity-takes.store";

function Portrait({
  caption,
  matched,
  children,
}: {
  caption: string;
  matched: boolean;
  children: ReactNode;
}) {
  return (
    <figure className="row-span-2 grid w-full grid-rows-subgrid gap-2">
      <div
        className={cn(
          "relative grid aspect-square place-items-center overflow-hidden rounded-xl border bg-muted",
          matched && "border-success",
        )}
      >
        {children}
      </div>
      <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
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

// The registered and live photos side by side, with the outcome between them.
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
      <Portrait caption={t("identity.registered")} matched={match && Boolean(photo)}>
        <RegisteredPhoto />
      </Portrait>
      {photo && (
        <>
          {match ? (
            <Equal aria-hidden className="size-6 text-success" />
          ) : (
            <EqualNot aria-hidden className="size-6 text-destructive" />
          )}
          <Portrait caption={t("identity.liveCapture")} matched={match}>
            <Shot src={photo.url} alt={t("identity.altLiveCapture")} />
          </Portrait>
        </>
      )}
    </div>
  );
}
