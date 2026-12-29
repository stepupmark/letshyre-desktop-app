import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

type SideSheetProps = {
  trigger: ReactElement;
  title: string;
  description: string;
  children: ReactNode;
};

// Built on Base UI directly: shadcn's sheet makes other components/ui files fail ui:drift.
export function SideSheet({ trigger, title, description, children }: SideSheetProps) {
  const { t } = useTranslation();
  return (
    <Dialog.Root>
      <Dialog.Trigger render={trigger} />
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-scrim/10 transition-opacity duration-(--duration-base) data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-y-0 end-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-s bg-popover text-popover-foreground shadow-lg transition-[opacity,translate] duration-(--duration-slow) ease-out outline-none data-ending-style:translate-x-3 data-ending-style:opacity-0 data-starting-style:translate-x-3 data-starting-style:opacity-0 rtl:data-ending-style:-translate-x-3 rtl:data-starting-style:-translate-x-3">
          <header className="flex items-start gap-4 border-b p-5">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-label text-brand-text">{title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-pretty text-muted-foreground">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              render={<Button variant="ghost" size="icon-sm" aria-label={t("common.close")} />}
            >
              <X aria-hidden />
            </Dialog.Close>
          </header>
          <div className="flex flex-col gap-6 p-5">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
