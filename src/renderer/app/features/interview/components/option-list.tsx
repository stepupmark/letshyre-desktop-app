import { Check } from "lucide-react";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type OptionListProps = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  label: string;
  errorId?: string | undefined;
};

const LETTER = /^[A-Za-z][.)]\s*/;

// Servers send options both with and without their own "A." prefix; ours replaces it, but
// only when every option has one, so a real leading "I)" survives.
const labelsOf = (options: readonly string[]): string[] =>
  options.every((option) => LETTER.test(option))
    ? options.map((option) => option.replace(LETTER, ""))
    : [...options];

// Chosen by position, so two options with the same text never select together.
export function OptionList({ options, selected, onSelect, label, errorId }: OptionListProps) {
  const [chosen, setChosen] = useState(() => {
    const index = options.indexOf(selected);
    return index === -1 ? null : String(index);
  });

  const choose = (value: string) => {
    const option = options[Number(value)];
    if (option === undefined) return;
    setChosen(value);
    onSelect(option);
  };

  return (
    <RadioGroup
      value={chosen}
      onValueChange={(value) => choose(String(value))}
      aria-label={label}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
      className="gap-0 divide-y overflow-hidden rounded-xl border"
    >
      {labelsOf(options).map((text, index) => {
        const letter = String.fromCharCode(65 + index);
        return (
          <Label
            key={letter}
            className="group/option relative min-h-15 cursor-pointer items-center gap-4 px-5 py-3.5 text-base leading-normal font-normal transition-colors duration-(--duration-fast) hover:bg-subtle has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-inset has-data-checked:bg-primary has-data-checked:text-primary-foreground has-data-checked:has-focus-visible:ring-foreground"
          >
            <RadioGroupItem value={String(index)} className="absolute opacity-0" />
            <span
              aria-hidden
              className="w-4 shrink-0 font-semibold text-muted-foreground group-has-data-checked/option:text-primary-foreground"
            >
              {letter}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="sr-only">{letter}. </span>
              {text}
            </span>
            <Check
              aria-hidden
              className="size-5 shrink-0 opacity-0 group-has-data-checked/option:opacity-100"
            />
          </Label>
        );
      })}
    </RadioGroup>
  );
}
