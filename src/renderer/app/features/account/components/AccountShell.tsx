import { useMutation } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { logoutMutation } from "@/features/auth";
import { Button } from "@/components/ui/button";

const LINKS = [
  { to: "/dashboard", key: "account.nav.home" },
  { to: "/scorecards", key: "account.nav.scorecards" },
  { to: "/profile", key: "account.nav.profile" },
] as const;

// The signed-in pages: Home, score cards and profile under one quiet bar.
export function AccountShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const logout = useMutation(logoutMutation());

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-10 px-8">
          <img src="/logo.png" alt="LetsHyre" className="h-6" />
          <nav aria-label={t("account.nav.label")} className="flex h-full items-stretch gap-7">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="relative flex items-center text-sm text-muted-foreground transition-colors outline-none after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 hover:text-foreground focus-visible:text-foreground focus-visible:after:opacity-60 aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100"
              >
                {t(link.key)}
              </NavLink>
            ))}
          </nav>
          <Button
            variant="ghost"
            size="sm"
            className="ms-auto text-muted-foreground"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut aria-hidden />
            {logout.isPending ? t("dashboard.loggingOut") : t("dashboard.logout")}
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-8 pt-10 pb-16">{children}</main>
    </div>
  );
}
