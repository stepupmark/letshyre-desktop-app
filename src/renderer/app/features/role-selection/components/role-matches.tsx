import { useTranslation } from "react-i18next";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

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
      <h3 id={id} className="text-sm font-medium">
        {t("role.clarifyTitle", { role: asked })}
      </h3>
      <RadioGroup
        aria-labelledby={id}
        value={picked}
        className="flex flex-wrap"
        onValueChange={(value) => onPick(String(value))}
      >
        {suggestions.map((suggestion) => (
          <Label
            key={suggestion}
            className="relative cursor-pointer rounded-lg border px-3.5 py-2 font-normal wrap-anywhere hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-data-checked:border-primary has-data-checked:font-medium has-data-checked:ring-1 has-data-checked:ring-primary"
          >
            <RadioGroupItem value={suggestion} disabled={disabled} className="absolute opacity-0" />
            {suggestion}
          </Label>
        ))}
      </RadioGroup>
    </section>
  );
}
