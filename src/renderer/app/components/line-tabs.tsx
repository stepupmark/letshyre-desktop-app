import { Tabs } from "@base-ui/react/tabs";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";

export type LineTab = {
  key: string;
  label: string;
  icon: LucideIcon;
  count: number;
  content: ReactNode;
};

const reveal = (event: SyntheticEvent<HTMLElement>) =>
  event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });

// Built on Base UI directly: shadcn's tabs makes other components/ui files fail ui:drift.
export function LineTabs({ label, tabs }: { label: string; tabs: LineTab[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ before: false, after: false });

  useEffect(() => {
    const strip = scroller.current;
    if (!strip) return undefined;
    const measure = () => {
      const at = Math.abs(strip.scrollLeft);
      setMore({ before: at > 1, after: at < strip.scrollWidth - strip.clientWidth - 1 });
    };
    strip.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    return () => {
      strip.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  return (
    <Tabs.Root defaultValue={tabs[0]?.key} className="min-w-0 rounded-xl border bg-card">
      <div
        ref={scroller}
        data-before={more.before}
        data-after={more.after}
        className="[scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-x-contain border-b px-4 data-[after=true]:mask-r-from-90% data-[before=true]:mask-l-from-90% rtl:data-[after=true]:mask-r-from-100% rtl:data-[after=true]:mask-l-from-90% rtl:data-[before=true]:mask-r-from-90% rtl:data-[before=true]:mask-l-from-100%"
      >
        <Tabs.List aria-label={label} className="relative flex h-12 w-max">
          {tabs.map(({ key, label: name, icon: Icon, count }) => (
            <Tabs.Tab
              key={key}
              value={key}
              onClick={reveal}
              onFocus={reveal}
              className="flex items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset data-active:text-brand-text"
            >
              <Icon aria-hidden className="size-4" />
              {name}
              <span className="min-w-5 rounded-full bg-muted px-1.5 text-center font-figures text-xs text-muted-foreground">
                {count}
              </span>
            </Tabs.Tab>
          ))}
          {/* Base UI measures from the physical left in both directions. */}
          <Tabs.Indicator
            className="absolute bottom-0 h-0.5 rounded-full bg-brand transition-[translate,width] duration-(--duration-slow) ease-out"
            style={{
              left: 0,
              translate: "var(--active-tab-left) 0",
              width: "var(--active-tab-width)",
            }}
          />
        </Tabs.List>
      </div>
      {tabs.map(({ key, content }) => (
        <Tabs.Panel
          key={key}
          value={key}
          className="rounded-b-xl p-6 outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset short:p-5"
        >
          {content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
