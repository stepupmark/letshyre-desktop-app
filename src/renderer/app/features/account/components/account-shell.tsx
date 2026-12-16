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
    <div className="min-h-screen">
      <a
        href="#main"
        className="fixed start-4 top-2 z-30 -translate-y-16 rounded-md bg-card px-3 py-2 text-sm font-medium ring-1 ring-border transition-transform outline-none focus-visible:translate-y-0 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("account.nav.skip")}
      </a>
      <header className="top-0 z-20 border-b bg-card sm:sticky">
        <AccountBar className="max-w-account" />
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-account px-4 pt-7 pb-16 outline-none sm:px-8 sm:pt-9"
      >
        <ViewTransition default={motion}>{children}</ViewTransition>
      </main>
    </div>
  );
}
