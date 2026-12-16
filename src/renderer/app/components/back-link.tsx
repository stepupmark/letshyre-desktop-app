import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useEffect, useEffectEvent, useRef } from "react";

type BackLinkProps = {
  label: string;
  // Spoken instead of the label, so it says where it goes ("Back to Security check").
  name?: string | undefined;
  onBack: () => void;
  disabled?: boolean | undefined;
  pending?: boolean | undefined;
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const modalOpen = () =>
  document.querySelector('[role="dialog"][data-open], [role="alertdialog"][data-open]') !== null;

// Every page's back link. Alt+Left goes back as in a browser; Esc is left to dialogs.
export function BackLink({ label, name, onBack, disabled, pending }: BackLinkProps) {
  const button = useRef<HTMLButtonElement>(null);
  // A link on its way out, or under a dialog, is not the one the candidate means.
  const isLive = useEffectEvent(() => {
    const link = button.current;
    return Boolean(link?.isConnected && !link.closest("[inert]") && !modalOpen());
  });
  const goBack = useEffectEvent(() => {
    if (!disabled && !pending) onBack();
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.key !== "ArrowLeft" || event.repeat) return;
      // On macOS Option+Left moves by word in a text field.
      if (event.defaultPrevented || isTyping(event.target) || !isLive()) return;
      event.preventDefault();
      goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
