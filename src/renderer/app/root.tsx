import { Compass, RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
} from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useSessionSync } from "@/features/session";
import { initI18n } from "@/i18n/i18n";
import { invoke, invokeQuietly } from "@/lib/ipc-client";
import { useRouteAnnouncer } from "@/lib/use-route-announcer";
import { AppProviders } from "@/providers/app-providers";
import "./app.css";
import { PageTitle } from "@/components/page-title";
import { StatusActions, StatusIcon, StatusScreen, StatusText } from "@/components/status-screen";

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
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  useEffect(() => {
    if (notFound) return;
    invokeQuietly("app.reportError", {
      source: "render",
      key: window.location.pathname.slice(0, 200),
      kind: (error instanceof Error ? error.name : typeof error).slice(0, 60),
    });
  }, [error, notFound]);

  return (
    <StatusScreen role="alert">
      <StatusIcon
        tone={notFound ? "neutral" : "danger"}
        icon={notFound ? Compass : TriangleAlert}
      />
      <StatusText
        title={
          <PageTitle size="notice">
            {notFound
              ? t("common.notFoundTitle", "This page doesn't exist")
              : t("common.errorTitle", "Something went wrong")}
          </PageTitle>
        }
      >
        {notFound
          ? t(
              "common.notFoundBody",
              "The link may be out of date. Go back to the start to carry on.",
            )
          : t("common.errorBody", "This page hit a problem. Reload it, or go back to the start.")}
      </StatusText>
      {import.meta.env.DEV && error instanceof Error && (
        <details className="w-full rounded-lg border bg-muted text-sm">
          <summary className="cursor-pointer rounded-lg px-3 py-2 text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
            {t("common.errorDetails", "Technical details")}
          </summary>
          <pre className="max-h-48 overflow-auto border-t px-3 py-2 font-mono text-xs whitespace-pre-wrap">
            {error.stack ?? error.message}
          </pre>
        </details>
      )}
      <StatusActions>
        {notFound ? (
          <Button onClick={() => window.location.assign("/")}>
            {t("common.home", "Back to start")}
          </Button>
        ) : (
          <>
            <Button onClick={() => window.location.reload()}>
              <RotateCw aria-hidden />
              {t("common.reload", "Reload page")}
            </Button>
            <Button variant="outline" onClick={() => window.location.assign("/")}>
              {t("common.home", "Back to start")}
            </Button>
          </>
        )}
      </StatusActions>
    </StatusScreen>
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
