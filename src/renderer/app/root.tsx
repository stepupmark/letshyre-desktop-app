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
import { useSessionSync } from "@/features/session";
import { initI18n } from "@/i18n/i18n";
import { invoke, invokeQuietly } from "@/lib/ipc-client";
import { useRouteAnnouncer } from "@/lib/use-route-announcer";
import { AppProviders } from "@/providers/app-providers";
import "./app.css";
import font from "@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2?url";
import { CrashScreen } from "@/components/crash-screen";
import { NotFoundScreen } from "@/components/not-found-screen";

// Without it a window's first frame shows Segoe UI.
export const links = () => [
  { rel: "preload", href: font, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const },
];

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

// Until the app is ready the window's own colour shows, which differs between the windows.
export function HydrateFallback() {
  return <div data-booting />;
}

function SessionSync() {
  useSessionSync();
  useRouteAnnouncer();
  return null;
}

// i18n may be what failed, so every string has its English fallback.
export function ErrorBoundary() {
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

  return notFound ? <NotFoundScreen /> : <CrashScreen error={error} />;
}

export default function Root() {
  return (
    <AppProviders>
      <SessionSync />
      <Outlet />
    </AppProviders>
  );
}
