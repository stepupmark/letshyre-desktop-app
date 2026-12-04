import { useMutation } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { ViewTransition, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { logoutMutation } from "@/features/auth";
import { Button } from "@/components/ui/button";
import { DisplayMenu } from "@/features/display";

const LINKS = [
  { to: "/dashboard", key: "account.nav.home" },
  { to: "/scorecards", key: "account.nav.scorecards" },
  { to: "/profile", key: "account.nav.profile" },
] as const;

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
      <header className="top-0 z-20 border-b bg-card sm:sticky">
        <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 px-4 py-2 sm:min-h-16 sm:grid-cols-[1fr_auto_1fr] sm:gap-8 sm:px-8 sm:py-0 3xl:max-w-7xl">
          <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto justify-self-start" />
          <nav
            aria-label={t("account.nav.label")}
            className="flex h-full flex-wrap items-stretch justify-end gap-1 sm:flex-nowrap"
          >
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="group relative flex min-h-8 items-center px-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground sm:px-2.5"
              >
                {({ isActive }) => (
                  <>
                    <span className="rounded-sm px-1 py-0.5 group-focus-visible:ring-3 group-focus-visible:ring-ring">
                      {t(link.key)}
                    </span>
                    {isActive && (
                      <ViewTransition name="nav-underline" share="slide-across">
                        <span
                          aria-hidden
                          className="absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-primary"
                        />
                      </ViewTransition>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="col-span-2 flex flex-wrap items-center gap-1 justify-self-end sm:col-span-1 sm:flex-nowrap">
            <DisplayMenu />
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
        className="mx-auto max-w-6xl px-4 pt-7 pb-16 outline-none sm:px-8 sm:pt-9 3xl:max-w-7xl"
      >
        {/* The bar stays put; only the page underneath changes. */}
        <ViewTransition default="page-change">{children}</ViewTransition>
      </main>
    </div>
  );
}
