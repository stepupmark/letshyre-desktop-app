import { useMutation, useQuery } from "@tanstack/react-query";
import { LogOut, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { logoutMutation } from "@/features/auth";
import { useSessionStore } from "@/features/session";
import { UpdateBanner } from "@/features/update";
import { Button } from "@/components/ui/button";
import { invoke } from "@/lib/ipc-client";
import { profileQuery } from "../queries/profile.queries";
import { CheckupCard } from "./CheckupCard";
import { ProfileCard } from "./ProfileCard";
import { SupportFooter } from "./SupportFooter";

export function DashboardScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((state) => state.snapshot.user);
  const logout = useMutation(logoutMutation());
  const navigate = useNavigate();
  const profile = useQuery(profileQuery());
  const isExhausted = (profile.data?.attempts?.remaining ?? 1) <= 0;
  const start = useMutation({
    mutationKey: ["session", "practice"],
    mutationFn: (practice: boolean) => invoke("session.practice", { on: practice }),
    onSuccess: () => void navigate("/setup/language"),
  });

  if (!user) return null;

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b bg-card px-6 py-3">
        <img src="/logo.png" alt="LetsHyre" className="h-7" />
        <Button
          variant="ghost"
          size="sm"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut aria-hidden />
          {logout.isPending ? t("dashboard.loggingOut") : t("dashboard.logout")}
        </Button>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
        <UpdateBanner />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold">
            {t("dashboard.welcomeName", { name: user.name.split(/\s+/)[0] ?? user.name })}
          </h1>
          <p className="text-muted-foreground">{t("dashboard.cardText")}</p>
        </div>
        <ProfileCard user={user} />
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              size="lg"
              variant="outline"
              disabled={start.isPending}
              onClick={() => start.mutate(true)}
            >
              {t("dashboard.practice")}
            </Button>
            <Button
              size="lg"
              disabled={isExhausted || start.isPending}
              onClick={() => start.mutate(false)}
            >
              {t("dashboard.takeInterview")}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{t("dashboard.practiceNote")}</p>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <ShieldCheck aria-hidden className="size-4 text-primary" />
            {t("dashboard.securityNote")}
          </p>
        </div>
        <CheckupCard />
        <SupportFooter />
      </main>
    </div>
  );
}
