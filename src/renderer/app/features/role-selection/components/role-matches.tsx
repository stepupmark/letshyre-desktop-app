import { Radio } from "@base-ui/react/radio";
import { useTranslation } from "react-i18next";
import { Loading } from "@/components/loading";
import { RadioGroup } from "@/components/ui/radio-group";

export function RoleMatchesLoading() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-xs font-medium text-muted-foreground">{t("role.findingMatches")}</span>
      <Loading label={t("role.checkingRole")} className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="relative block h-23 overflow-hidden rounded-[0.6875rem] border bg-muted after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-card/70 after:to-transparent motion-reduce:after:hidden"
          />
        ))}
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
    <section className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-xs font-medium text-muted-foreground">
          {t("role.clarifyTitle", { role: asked })}
        </h2>
        <span className="text-xs text-faint-foreground">{t("role.pickHint")}</span>
      </div>
      <RadioGroup
        aria-labelledby={id}
        value={picked}
        onValueChange={onPick}
        className="gap-3 sm:grid-cols-3"
      >
        {suggestions.map((suggestion, index) => (
          <Radio.Root
            key={suggestion}
            value={suggestion}
            disabled={disabled}
            style={{ animationDelay: `${index * 48}ms` }}
            className="group/role flex min-h-24 animate-item-reveal items-start justify-between gap-2 rounded-[0.6875rem] border bg-subtle p-4 text-start transition-[background-color,border-color,transform] duration-(--duration-base) ease-(--ease-out) outline-none hover:-translate-y-px hover:border-foreground/15 hover:bg-subtle-hover focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:-translate-y-px data-checked:border-primary data-checked:bg-card data-disabled:cursor-not-allowed data-disabled:opacity-60"
          >
            <span className="text-[0.84rem] leading-snug font-semibold tracking-[-0.01em]">
              {suggestion}
            </span>
            <span
              aria-hidden
              className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border-[1.5px] border-input bg-card transition-colors duration-(--duration-base) group-data-checked/role:border-primary group-data-checked/role:bg-primary"
            >
              <svg viewBox="0 0 12 12" fill="none" className="size-2.5 text-primary-foreground">
                <path
                  d="M2.5 6.3 4.9 8.7 9.6 3.5"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  className="transition-[stroke-dashoffset] delay-40 duration-(--duration-slow) ease-(--ease-out) [stroke-dasharray:1] [stroke-dashoffset:1] group-data-checked/role:[stroke-dashoffset:0]"
                />
              </svg>
            </span>
          </Radio.Root>
        ))}
      </RadioGroup>
    </section>
  );
}
