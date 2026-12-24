import type { LucideIcon } from "lucide-react";
import { useId } from "react";
import { Panel, PanelHeader } from "@/components/panel";

type Tip = { icon: LucideIcon; title: string; body: string };

export function TipsPanel({ title, tips }: { title: string; tips: readonly Tip[] }) {
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId}>
      <PanelHeader titleId={titleId} title={title} />
      <ul className="divide-y">
        {tips.map(({ icon: Icon, title: name, body }) => (
          <li key={name} className="flex items-center gap-4 px-6 py-2.5">
            <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="font-medium">{name}</p>
              <p className="text-note text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
