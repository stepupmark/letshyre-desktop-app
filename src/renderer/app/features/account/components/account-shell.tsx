import { ViewTransition, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DisplayMenu } from "@/features/display";
import { AccountMenu } from "./account-menu";

export function AccountShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="fixed start-4 top-2 z-30 -translate-y-16 rounded-md bg-card px-3 py-2 text-sm font-medium shadow-sm ring-1 ring-border transition-transform outline-none focus-visible:translate-y-0 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("account.nav.skip")}
      </a>
      <header className="top-0 z-20 border-b bg-card sm:sticky">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-8 3xl:max-w-7xl">
          <img src="/logo.png" alt="LetsHyre" className="h-6 w-auto" />
          <div className="flex items-center gap-2">
            <DisplayMenu />
            <span aria-hidden className="h-6 w-px bg-border" />
            <AccountMenu />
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
