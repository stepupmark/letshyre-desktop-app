import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

type OptionListProps = {
  options: readonly string[];
  selected: string;
  onSelect: (option: string) => void;
  label: string;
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
export function OptionList({ options, selected, onSelect, label }: OptionListProps) {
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
    <div className="flex flex-col gap-3" role="radiogroup" aria-label={label}>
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
              {String.fromCharCode(65 + index)}. {labels[index]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
