import type { LucideIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { IconTile } from "@/components/icon-tile";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type WarningDialogProps = {
  icon: LucideIcon;
  tone: "warning" | "danger";
  title: string;
  description: string;
  initialFocus: RefObject<HTMLButtonElement | null>;
  // What went wrong with a button's action, if it did.
  error: string | null;
  actions: ReactNode;
  children?: ReactNode;
};

export function WarningDialog({
  icon,
  tone,
  title,
  description,
  initialFocus,
  error,
  actions,
  children,
}: WarningDialogProps) {
  return (
    <AlertDialog open>
      <AlertDialogContent
        initialFocus={initialFocus}
        className="block max-h-dvh overflow-y-auto p-9 data-[size=default]:sm:max-w-135 short:p-7"
      >
        <div className="flex items-start gap-5">
          <IconTile icon={icon} tone={tone} className="size-13 rounded-lg [&_svg]:size-6.5" />
          <div className="min-w-0 flex-1">
            <AlertDialogTitle className="text-section font-semibold">{title}</AlertDialogTitle>
            <AlertDialogDescription className="mt-1.5 text-base wrap-anywhere">
              {description}
            </AlertDialogDescription>
          </div>
        </div>
        {children}
        <div className="mt-8 flex flex-col gap-3 short:mt-6">{actions}</div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
