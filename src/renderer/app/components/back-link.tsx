import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useRef } from "react";
import { useBackShortcut } from "@/lib/use-back-shortcut";

type BackLinkProps = {
  label: string;
  // Spoken instead of the label, so it says where it goes ("Back to Security check").
  name?: string | undefined;
  onBack: () => void;
  disabled?: boolean | undefined;
  pending?: boolean | undefined;
};

export function BackLink({ label, name, onBack, disabled, pending }: BackLinkProps) {
  const button = useRef<HTMLButtonElement>(null);
  useBackShortcut(button, onBack, Boolean(disabled || pending));

  return (
    <button
      ref={button}
      type="button"
      aria-label={name}
      aria-keyshortcuts="Alt+ArrowLeft"
      disabled={disabled || pending}
      onClick={onBack}
      className="group -ms-2 inline-flex min-h-8 items-center gap-1 self-start rounded-md ps-1.5 pe-2.5 text-sm text-muted-foreground transition-colors outline-none hover:bg-foreground/6 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring disabled:text-faint-foreground disabled:hover:bg-transparent"
    >
      {pending ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        <ChevronLeft
          aria-hidden
          className="size-4 transition-transform duration-(--duration-fast) motion-safe:group-hover:-translate-x-0.5 rtl:-scale-x-100 motion-safe:rtl:group-hover:translate-x-0.5"
        />
      )}
      {label}
    </button>
  );
}
