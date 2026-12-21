import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { textSizeQuery } from "../queries/display.queries";
import { MotionToggle } from "./motion-toggle";
import { TextSizeSelect } from "./text-size-select";

export function DisplayMenu({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  // Loaded before the menu opens, so its first control is ready to take focus.
  useQuery(textSizeQuery());
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={compact ? t("account.nav.display") : undefined}
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <SlidersHorizontal aria-hidden />
        <span className={compact ? "hidden xl:inline" : undefined}>{t("account.nav.display")}</span>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t("account.nav.display")}
        className="flex flex-col gap-4"
      >
        <TextSizeSelect className="justify-between" />
        <MotionToggle />
      </PopoverContent>
    </Popover>
  );
}
