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
    <dl className="grid gap-x-12 gap-y-6 md:grid-cols-2">
      {strength && (
        <div className="flex flex-col gap-1.5">
          <dt className="text-label text-band-strong">{t("scorecard.strength")}</dt>
          <dd className="text-reading">{strength}</dd>
        </div>
      )}
      {gap && (
        <div className="flex flex-col gap-1.5">
          <dt className="text-label text-band-partial">{t("scorecard.workOn")}</dt>
          <dd className="text-reading">{gap}</dd>
        </div>
      )}
    </dl>
  );
}
