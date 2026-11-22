import { useMutation } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { logoutMutation } from "@/features/auth";
import { Button } from "@/components/ui/button";
import { TextSizeSelect } from "./TextSizeSelect";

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
      <a
        href="#main"
        className="fixed start-4 top-2 z-30 -translate-y-16 rounded-md bg-card px-3 py-2 text-sm font-medium shadow-sm ring-1 ring-border transition-transform outline-none focus-visible:translate-y-0 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("account.nav.skip")}
      </a>
      <header className="sticky top-0 z-20 border-b bg-card">
        {/* Equal outer columns keep the links centred whatever the sides hold. */}
        <div className="mx-auto grid h-14 max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-8 px-8 3xl:max-w-6xl">
          <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto justify-self-start" />
          <nav aria-label={t("account.nav.label")} className="flex h-full items-stretch gap-1">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="group relative flex items-center px-2.5 text-sm text-muted-foreground transition-colors outline-none after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.5 after:bg-primary after:opacity-0 after:transition-opacity hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100"
              >
                <span className="rounded-sm px-1 py-0.5 group-focus-visible:ring-3 group-focus-visible:ring-ring">
                  {t(link.key)}
                </span>
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-4 justify-self-end">
            <TextSizeSelect />
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-foreground"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOut aria-hidden />
              {logout.isPending ? t("dashboard.loggingOut") : t("dashboard.logout")}
            </Button>
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-5xl px-8 pt-10 pb-16 outline-none 3xl:max-w-6xl"
      >
        {children}
      </main>
    </div>
  );
}
