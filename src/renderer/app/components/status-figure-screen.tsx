import type { ReactNode } from "react";
import { StatusScreen } from "@/components/status-screen";

// A StatusScreen headed by a drawing of what happened.
export function StatusFigureScreen({
  figure,
  children,
}: {
  figure: ReactNode;
  children: ReactNode;
}) {
  return (
    <StatusScreen
      role="alert"
      className="duration-slow animate-in items-stretch gap-0 overflow-hidden p-0 ease-out fade-in slide-in-from-bottom-2"
    >
      <div className="flex justify-center border-b bg-background px-8 py-6">{figure}</div>
      <div className="flex flex-col gap-6 p-8">{children}</div>
    </StatusScreen>
  );
}
