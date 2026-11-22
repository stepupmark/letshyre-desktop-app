import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MotionToggle } from "./MotionToggle";
import { TextSizeSelect } from "./TextSizeSelect";

// How the app looks on this computer, kept behind one button so the bar stays short at any
// text size.
export function DisplayMenu() {
  const { t } = useTranslation();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
          <SlidersHorizontal aria-hidden />
          {t("account.nav.display")}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t("account.nav.display")} className="flex flex-col gap-4">
        <TextSizeSelect className="justify-between" />
        <MotionToggle />
      </PopoverContent>
    </Popover>
  );
}
