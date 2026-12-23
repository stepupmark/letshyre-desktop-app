import { ChevronLeft } from "lucide-react";
import { useRef } from "react";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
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
    <Button
      ref={button}
      variant="ghost"
      aria-label={name}
      aria-keyshortcuts="Alt+ArrowLeft"
      disabled={disabled || pending}
      onClick={onBack}
      className="group -ms-2 self-start ps-1.5 font-normal text-muted-foreground hover:bg-foreground/6"
    >
      {pending ? (
        <Spinner show />
      ) : (
        <ChevronLeft
          aria-hidden
          className="transition-transform duration-(--duration-fast) motion-safe:group-hover:-translate-x-0.5 rtl:-scale-x-100 motion-safe:rtl:group-hover:translate-x-0.5"
        />
      )}
      {label}
    </Button>
  );
}
