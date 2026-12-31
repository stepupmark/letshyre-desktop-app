import { CircleCheck } from "lucide-react";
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
      className="gap-3"
    >
      {labelsOf(options).map((text, index) => {
        const letter = String.fromCharCode(65 + index);
        return (
          <Label
            key={letter}
            style={{ animationDelay: `${Math.min(index + 1, 5) * 30}ms` }}
            className="group/option relative min-h-16.5 cursor-pointer items-center gap-4 rounded-xl border bg-card px-4 py-3 text-base leading-normal font-normal transition-[background-color,border-color,box-shadow,opacity] duration-(--duration-fast) hover:border-input in-data-arrived:animate-arrive in-data-sent:not-has-data-checked:opacity-40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-data-checked:border-primary has-data-checked:bg-brand-muted/50 has-data-checked:not-has-focus-visible:ring-1 has-data-checked:not-has-focus-visible:ring-primary short:min-h-14 short:py-2.5"
          >
            <RadioGroupItem value={String(index)} className="absolute opacity-0" />
            <span
              aria-hidden
              className="grid size-8.5 shrink-0 place-items-center rounded-md bg-muted text-sm font-semibold text-muted-foreground transition-colors duration-(--duration-fast) group-has-data-checked/option:bg-primary group-has-data-checked/option:text-primary-foreground"
            >
              {letter}
            </span>
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="sr-only">{letter}. </span>
              {text}
            </span>
            <CircleCheck
              aria-hidden
              className="me-1 size-5.5 shrink-0 text-primary opacity-0 group-has-data-checked/option:opacity-100"
            />
          </Label>
        );
      })}
    </RadioGroup>
  );
}
