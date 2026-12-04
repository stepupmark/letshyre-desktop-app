import { useId, type ReactNode } from "react";
import { Field, FieldLabel } from "@/components/ui/field";
import { RadioGroupItem } from "@/components/ui/radio-group";

// shadcn's choice card: the whole row is the radio's label, so the target is large.
export function RadioCard({
  value,
  disabled,
  lang,
  children,
}: {
  value: string;
  disabled?: boolean;
  lang?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        <RadioGroupItem id={id} value={value} disabled={disabled} />
        <span lang={lang} className="text-sm">
          {children}
        </span>
      </Field>
    </FieldLabel>
  );
}
