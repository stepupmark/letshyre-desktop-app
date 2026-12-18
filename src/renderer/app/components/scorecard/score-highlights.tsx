import { useTranslation } from "react-i18next";

export function ScoreHighlights({
  strength,
  gap,
}: {
  strength: string | null;
  gap: string | null;
}) {
  const { t } = useTranslation();
  if (!strength && !gap) return null;
  return (
    <dl className="grid overflow-hidden rounded-xl border bg-card md:grid-cols-2 md:divide-x md:rtl:divide-x-reverse">
      {strength && (
        <div className="flex flex-col gap-1.5 p-5 sm:p-6">
          <dt className="text-sm font-semibold text-band-strong">{t("scorecard.strength")}</dt>
          <dd className="text-sm text-pretty">{strength}</dd>
        </div>
      )}
      {gap && (
        <div className="flex flex-col gap-1.5 border-t p-5 sm:p-6 md:border-t-0">
          <dt className="text-sm font-semibold text-band-partial">{t("scorecard.workOn")}</dt>
          <dd className="text-sm text-pretty">{gap}</dd>
        </div>
      )}
    </dl>
  );
}
