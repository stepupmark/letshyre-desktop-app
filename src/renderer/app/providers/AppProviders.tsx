import type { ReactNode } from "react";
import { MotionProvider } from "@/features/display";
import { I18nProvider } from "./I18nProvider";
import { QueryProvider } from "./QueryProvider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <I18nProvider>
        <MotionProvider>{children}</MotionProvider>
      </I18nProvider>
    </QueryProvider>
  );
}
