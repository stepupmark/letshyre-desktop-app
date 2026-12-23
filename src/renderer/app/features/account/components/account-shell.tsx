import { ViewTransition, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router";
import { usePageMotion } from "@/lib/use-page-motion";
import { AccountBar } from "./account-bar";

export function AccountShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const segments = useLocation().pathname.split("/").filter(Boolean);
  const motion = usePageMotion(segments[0] ?? "", segments.length);

  return (
    <div className="min-h-screen [--bar:3.5625rem] sm:[--bar:4.0625rem] short:[--bar:3.0625rem]">
      <a
        href="#main"
        className="fixed start-4 top-2 z-30 -translate-y-16 rounded-md bg-card px-3 py-2 text-sm font-medium ring-1 ring-border transition-transform outline-none focus-visible:translate-y-0 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("account.nav.skip")}
      </a>
      <header className="top-0 z-20 border-b bg-card [view-transition-name:account-bar] sm:sticky">
        <AccountBar className="max-w-account" />
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        <ViewTransition default={motion}>{children}</ViewTransition>
      </main>
    </div>
  );
}
