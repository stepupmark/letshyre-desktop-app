import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import { useSessionSync } from "@/features/session";
import { initI18n } from "@/i18n/i18n";
import { invoke } from "@/lib/ipc-client";
import { AppProviders } from "@/providers/AppProviders";
import type { Route } from "./+types/root";
import "./app.css";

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
  return null;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : "Something went wrong.";

  return (
    <main className="grid min-h-screen place-items-center p-8">
      <p role="alert" className="text-lg font-medium">
        {message}
      </p>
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
