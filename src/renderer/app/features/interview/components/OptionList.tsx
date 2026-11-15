import { cn } from "@/lib/cn";

type OptionListProps = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  label: string;
};

// Servers send options both with and without their own "A." prefix; ours replaces it.
const stripLetter = (option: string): string => option.replace(/^[A-Za-z][.)]\s*/, "");

export function OptionList({ options, selected, onSelect, label }: OptionListProps) {
  return (
    <div className="flex flex-col gap-3" role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const isSelected = selected === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(option)}
            className={cn(
              "flex items-center gap-3 rounded-lg border p-4 text-start transition-colors select-none",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              isSelected ? "border-primary bg-primary/5" : "bg-card hover:bg-muted",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                isSelected ? "border-primary" : "border-input",
              )}
            >
              {isSelected && <span className="size-2.5 rounded-full bg-primary" />}
            </span>
            <span>
              {String.fromCharCode(65 + index)}. {stripLetter(option)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
