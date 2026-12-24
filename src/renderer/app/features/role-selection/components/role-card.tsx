import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/cn";

type RoleCardProps = {
  value: string;
  selected: boolean;
  disabled: boolean;
  title: string;
  note?: string;
  children?: ReactNode;
};

export function RoleCard({ value, selected, disabled, title, note, children }: RoleCardProps) {
  const id = useId();
  return (
    <div
      className={cn(
        "rounded-xl border bg-card transition-[border-color,box-shadow]",
        selected && "border-primary ring-1 ring-primary",
      )}
    >
      <Label
        htmlFor={id}
        className={cn(
          "flex cursor-pointer items-start gap-4 px-6 py-5.5 font-normal short:py-4",
          selected && "cursor-default pb-0 short:pb-0",
        )}
      >
        <RadioGroupItem id={id} value={value} disabled={disabled} className="mt-0.5 size-5" />
        <span className="min-w-0">
          <span className="block text-label wrap-anywhere">{title}</span>
          {note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}
        </span>
      </Label>
      {selected && (
        // Arrow keys in the search box or the chips must not move the choice of card.
        <div
          role="presentation"
          className="ps-15 pe-6 pb-6 short:pb-4"
          onKeyDown={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      )}
    </div>
  );
}
