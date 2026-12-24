import { useQuery } from "@tanstack/react-query";
import { RotateCcw, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { profilePhotoQuery, profileQuery } from "@/features/profile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// Fills the box around it with the profile photo, or says why there is none.
export function RegisteredPhoto() {
  const { t } = useTranslation();
  const profile = useQuery(profileQuery());
  const photoUrl = profile.data?.photoUrl;
  // Main fetches only the URL the profile gave it, so the photo waits for the profile.
  const registered = useQuery({ ...profilePhotoQuery(), enabled: Boolean(photoUrl) });

  if (registered.data) {
    return (
      <img
        src={registered.data}
        alt={t("identity.altRegistered")}
        className="absolute inset-0 size-full object-cover"
      />
    );
  }
  if (profile.isPending || (photoUrl && registered.isFetching)) {
    return (
      <>
        <Skeleton className="absolute inset-0 rounded-none" />
        <span className="sr-only">{t("identity.profilePhotoLoading")}</span>
      </>
    );
  }
  const failed = profile.isError || Boolean(photoUrl);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted p-4 text-center">
      <UserRound aria-hidden className="size-8 text-muted-foreground" strokeWidth={1.5} />
      <p className="text-sm text-muted-foreground">
        {t(failed ? "identity.profilePhotoFailed" : "identity.profilePhotoNone")}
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
