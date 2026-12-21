import { CircleHelp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmergencyNote } from "@/components/emergency-note";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const TIPS = ["blocked", "inUse", "screen"] as const;

export function HelpDialog() {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("setupHelp.open")}
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <CircleHelp aria-hidden />
        <span className="hidden xl:inline">{t("setupHelp.short")}</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("setupHelp.title")}</DialogTitle>
          <DialogDescription>{t("setupHelp.sub")}</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3 text-sm text-pretty">
          {TIPS.map((tip) => (
            <li key={tip} className="flex items-start gap-2.5">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
              <span>
                <strong className="font-medium">{t(`setupHelp.tips.${tip}.title`)}</strong>{" "}
                <span className="text-muted-foreground">{t(`setupHelp.tips.${tip}.body`)}</span>
              </span>
            </li>
          ))}
        </ul>
        <EmergencyNote />
        <DialogFooter>
          <DialogClose render={<Button />}>{t("setupHelp.done")}</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
