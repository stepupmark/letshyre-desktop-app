import { CircleCheck, CircleX } from "lucide-react";
import { useId } from "react";
import { SectionTitle } from "@/components/section-title";

type RuleListProps = { title: string; tone: "do" | "dont"; items: string[]; className?: string };

export function RuleList({ title, tone, items, className }: RuleListProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={className}>
      <SectionTitle id={titleId} size="label">
        {title}
      </SectionTitle>
      <ul className="mt-5 flex flex-col gap-4.5 short:mt-3 short:gap-3">
        {items.map((text) => (
          <li key={text} className="flex items-start gap-3 text-sm">
            {tone === "do" ? (
              <CircleCheck
                aria-hidden
                strokeWidth={1.75}
                className="size-5 shrink-0 text-success"
              />
            ) : (
              <CircleX
                aria-hidden
                strokeWidth={1.75}
                className="size-5 shrink-0 text-destructive"
              />
            )}
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
