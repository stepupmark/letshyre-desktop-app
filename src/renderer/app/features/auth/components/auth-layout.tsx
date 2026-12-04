import type { ReactNode } from "react";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen content-start justify-items-center border-t-4 border-primary bg-surface-tint px-6 pt-[clamp(2rem,13vh,9rem)] pb-8">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <img src="/logo.png" alt="LetsHyre" className="h-8 self-start" />
        {children}
      </div>
    </main>
  );
}
