import { CircleCheck } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { PageTitle } from "@/components/page-title";

export function BackOnline({ wasPaused }: { wasPaused: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div
      role="status"
      className="grid flex-1 place-content-center justify-items-center gap-2 px-5 py-10 text-center"
    >
      <CircleCheck aria-hidden className="mb-2 size-10 text-success" strokeWidth={1.75} />
      <PageTitle ref={ref} size="heading" tabIndex={-1} className="outline-none">
        {t("reconnect.back.title")}
      </PageTitle>
      <p className="max-w-prose text-muted-foreground">
        {t(wasPaused ? "reconnect.back.paused" : "reconnect.back.running")}
      </p>
    </div>
  );
}
