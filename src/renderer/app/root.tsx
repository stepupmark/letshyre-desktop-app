import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useSessionSync } from "@/features/session";
import { initI18n } from "@/i18n/i18n";
import { invoke } from "@/lib/ipc-client";
import { useRouteAnnouncer } from "@/lib/use-route-announcer";
import { AppProviders } from "@/providers/app-providers";
import "./app.css";
import { PageTitle } from "@/components/ui/page-title";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>LetsHyre Secure Interview</title>
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export async function clientLoader() {
  await initI18n(await invoke("locale.get"));
  return null;
}

export function HydrateFallback() {
  return null;
}

function SessionSync() {
  useSessionSync();
  useRouteAnnouncer();
  return null;
}

// i18n may be what failed, so every string has its English fallback.
export function ErrorBoundary() {
  const { t } = useTranslation();

  return (
    <main className="grid min-h-screen place-items-center bg-background p-8">
      <div role="alert" className="flex max-w-md flex-col items-center gap-4 text-center">
        <PageTitle size="notice">{t("common.errorTitle", "Something went wrong")}</PageTitle>
        <p className="text-muted-foreground">
          {t("common.errorBody", "This page hit a problem. Reload it, or go back to the start.")}
        </p>
        <div className="flex gap-3">
          <Button onClick={() => window.location.reload()}>
            {t("common.reload", "Reload page")}
          </Button>
          <Button variant="outline" onClick={() => window.location.assign("/")}>
            {t("common.home", "Back to start")}
          </Button>
        </div>
      </div>
    </main>
  );
}

export default function Root() {
  return (
    <AppProviders>
      <SessionSync />
      <Outlet />
    </AppProviders>
  );
}
