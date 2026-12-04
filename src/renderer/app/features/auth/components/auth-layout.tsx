import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <main className="grid min-h-screen content-start bg-card min-[44rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] min-[44rem]:content-stretch">
      <div className="bg-surface-tint px-6 py-5 min-[44rem]:grid min-[44rem]:grid-rows-[auto_1fr_auto] min-[44rem]:gap-8 min-[44rem]:px-[clamp(2rem,5vw,6rem)] min-[44rem]:py-10">
        <img src="/logo.png" alt="LetsHyre" className="h-7 min-[44rem]:h-8" />
        <p className="hidden max-w-[9ch] self-center text-[clamp(2.5rem,4.8vw,5.25rem)] leading-[0.98] font-semibold tracking-[-0.055em] text-balance text-interview-panel min-[44rem]:block">
          {t("login.product")}
        </p>
        <p className="hidden items-start gap-2.5 text-sm text-pretty text-muted-foreground min-[44rem]:flex">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-text" />
          {t("login.footSecured")}
        </p>
      </div>
      <div className="grid min-w-0 place-items-center px-6 py-10 min-[44rem]:px-10">
        <div className="flex w-full max-w-sm flex-col gap-7">{children}</div>
      </div>
    </main>
  );
}
