import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function LeaveButton({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="outline" className="h-10 press px-4" onClick={onLeave}>
      {t("interviewWindow.exitButton")}
    </Button>
  );
}
