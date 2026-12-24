import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { PageTitle } from "@/components/page-title";

type ReconnectHeadingProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
};

export function ReconnectHeading({ icon: Icon, title, body, children }: ReconnectHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  // The question had the focus and is hidden now.
  useEffect(() => ref.current?.focus(), []);

  return (
    <div className="flex gap-4">
      <Icon aria-hidden className="mt-0.5 size-6.5 shrink-0" strokeWidth={1.75} />
      <div className="min-w-0">
        <div role="status">
          <PageTitle ref={ref} size="heading" tabIndex={-1} className="outline-none">
            {title}
          </PageTitle>
          <p className="mt-1.5 max-w-prose wrap-anywhere text-muted-foreground">{body}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
