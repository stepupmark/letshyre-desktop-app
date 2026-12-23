import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { RadioCard } from "@/components/radio-card";
import { SectionTitle } from "@/components/section-title";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";

export function RoleMatchesLoading() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm text-muted-foreground">{t("role.findingMatches")}</span>
      <Loading label={t("role.checkingRole")} className="flex flex-col gap-2">
        <Skeleton className="h-10 rounded-lg" />
        <Skeleton className="h-10 rounded-lg" />
        <Skeleton className="h-10 rounded-lg" />
      </Loading>
    </div>
  );
}

type RoleMatchesProps = {
  id: string;
  asked: string;
  suggestions: string[];
  picked: string;
  disabled: boolean;
  onPick: (value: string) => void;
};

export function RoleMatches({
  id,
  asked,
  suggestions,
  picked,
  disabled,
  onPick,
}: RoleMatchesProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle id={id} size="label">
        {t("role.clarifyTitle", { role: asked })}
      </SectionTitle>
      <RadioGroup aria-labelledby={id} value={picked} onValueChange={onPick}>
        {suggestions.map((suggestion) => (
          <RadioCard key={suggestion} value={suggestion} disabled={disabled}>
            {suggestion}
          </RadioCard>
        ))}
      </RadioGroup>
    </section>
  );
}
