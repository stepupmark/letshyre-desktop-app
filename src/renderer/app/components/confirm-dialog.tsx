import { useRef, type ReactNode } from "react";
import { Spinner } from "@/components/motion";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: string;
  children?: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  tone?: "default" | "destructive";
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// Opens with the safe choice focused.
export function ConfirmDialog({
  open,
  title,
  body,
  children,
  cancelLabel,
  confirmLabel,
  tone = "default",
  pending = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !pending && onCancel()}>
      <AlertDialogContent
        className="gap-0 p-8 data-[size=default]:sm:max-w-lg short:p-6"
        initialFocus={cancel}
      >
        <AlertDialogTitle className="text-section font-semibold">{title}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-base">{body}</AlertDialogDescription>
        {children}
        <div className="mt-8 flex flex-wrap justify-end gap-3 short:mt-6">
          <Button
            ref={cancel}
            variant="outline"
            className="h-10 px-4"
            disabled={pending}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={tone}
            className={
              tone === "destructive"
                ? "h-10 bg-destructive px-4 text-destructive-foreground hover:bg-destructive-hover"
                : "h-10 px-4"
            }
            disabled={pending}
            onClick={onConfirm}
          >
            <Spinner show={pending} />
            {confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
