import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { RadioCard } from "@/components/radio-card";
import { SectionTitle } from "@/components/section-title";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";

export function RoleMatchesLoading() {
  const { t } = useTranslation();
  return (
    <Loading label={t("role.checkingRole")} className="grid gap-3 sm:grid-cols-3">
      <Skeleton className="h-16 rounded-xl" />
      <Skeleton className="h-16 rounded-xl" />
      <Skeleton className="h-16 rounded-xl" />
    </Loading>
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
      <div className="flex flex-col gap-0.5">
        <SectionTitle id={id} size="label">
          {t("role.clarifyTitle", { role: asked })}
        </SectionTitle>
        <p className="text-sm text-muted-foreground">{t("role.clarifySub")}</p>
      </div>
      <RadioGroup
        aria-labelledby={id}
        value={picked}
        onValueChange={onPick}
        className="sm:grid-cols-3"
      >
        {suggestions.map((suggestion) => (
          <RadioCard key={suggestion} value={suggestion} disabled={disabled}>
            {suggestion}
          </RadioCard>
        ))}
      </RadioGroup>
    </section>
  );
}
