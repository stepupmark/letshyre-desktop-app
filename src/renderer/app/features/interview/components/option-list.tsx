import { Check } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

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

// Chosen by position, so two options with the same text never select together. Arrow keys
// move through the group as one tab stop.
export function OptionList({ options, selected, onSelect, label, errorId }: OptionListProps) {
  const [chosen, setChosen] = useState(() => options.indexOf(selected));
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const labels = labelsOf(options);

  const choose = (index: number) => {
    const option = options[index];
    if (option === undefined) return;
    setChosen(index);
    onSelect(option);
    buttons.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? 1
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    choose((index + step + options.length) % options.length);
  };

  return (
    <div
      className="flex flex-col gap-3"
      role="radiogroup"
      aria-label={label}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
    >
      {options.map((_, index) => {
        const isSelected = chosen === index;
        const isTabStop = chosen === -1 ? index === 0 : isSelected;
        return (
          <button
            key={index}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isTabStop ? 0 : -1}
            onClick={() => choose(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "flex min-h-16 items-center gap-4 rounded-xl border px-5 py-4 text-start transition-colors duration-(--duration-fast) select-none active:translate-y-px",
              "focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-muted/40 text-muted-foreground hover:border-faint-foreground hover:text-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-md text-xs font-bold transition-colors duration-(--duration-fast)",
                isSelected
                  ? "bg-primary-foreground text-primary"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {String.fromCharCode(65 + index)}
            </span>
            <span className="min-w-0 flex-1 text-pretty wrap-anywhere">
              <span className="sr-only">{String.fromCharCode(65 + index)}. </span>
              {labels[index]}
            </span>
            {isSelected && <Check aria-hidden className="size-5 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
