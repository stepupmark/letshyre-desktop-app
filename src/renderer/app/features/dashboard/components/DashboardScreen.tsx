import { useMutation, useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useSessionStore } from "@/features/session";
import { HAS_LANGUAGE_CHOICE, useAdvance } from "@/features/setup";
import { UpdateBanner } from "@/features/update";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { invoke } from "@/lib/ipc-client";
import { profileQuery } from "@/features/profile";
import { CheckupCard } from "./CheckupCard";
import { ProfileCard } from "./ProfileCard";
import { SupportFooter } from "./SupportFooter";
import { PageTitle } from "@/components/ui/page-title";

export function DashboardScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((state) => state.snapshot.user);
  const navigate = useNavigate();
  const profile = useQuery(profileQuery());
  const isExhausted = (profile.data?.attempts?.remaining ?? 1) <= 0;
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("security");
  const start = useMutation({
    mutationKey: ["session", "practice"],
    mutationFn: (practice: boolean) => invoke("session.practice", { on: practice }),
    onSuccess: () => {
      if (HAS_LANGUAGE_CHOICE) void navigate("/setup/language");
      else advance(undefined, () => void navigate("/setup/security"));
    },
  });
  const isStarting = start.isPending || isAdvancing;

  if (!user) return null;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <UpdateBanner />
      <div className="flex flex-col gap-2">
        <PageTitle>
          {t("dashboard.welcomeName", { name: user.name.split(/\s+/)[0] ?? user.name })}
        </PageTitle>
        <p className="text-muted-foreground">{t("dashboard.cardText")}</p>
      </div>
      <ProfileCard user={user} />
      <div className="flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            size="lg"
            variant="outline"
            disabled={isStarting}
            onClick={() => start.mutate(true)}
          >
            {t("dashboard.practice")}
          </Button>
          <Button
            size="lg"
            disabled={isExhausted || isStarting}
            onClick={() => start.mutate(false)}
          >
            {t("dashboard.takeInterview")}
          </Button>
        </div>
        {refusalKey && <Alert className="self-stretch">{t(refusalKey)}</Alert>}
        <p className="text-sm text-muted-foreground">{t("dashboard.practiceNote")}</p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <ShieldCheck aria-hidden className="size-4 text-primary" />
          {t("dashboard.securityNote")}
        </p>
      </div>
      <CheckupCard />
      <SupportFooter />
    </div>
  );
}
