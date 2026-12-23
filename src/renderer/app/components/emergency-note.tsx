import { Keyboard } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Kbd } from "@/components/ui/kbd";
import { emergencyKeys } from "@/lib/emergency-keys";

export function EmergencyNote() {
  const { t } = useTranslation();
  // The keys are drawn as key caps inside the translated sentence.
  const [before = "", after = ""] = t("interviewWindow.emergency", { keys: "\u0000" }).split(
    "\u0000",
  );
  const keys = emergencyKeys().split(" + ");
  return (
    <p className="flex items-start gap-3">
      <Keyboard aria-hidden className="mt-1.5 size-4 shrink-0 text-muted-foreground" />
      <span className="leading-7">
        {before}
        <span className="inline-flex flex-wrap items-center gap-1 align-middle">
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
        {after}
      </span>
    </p>
  );
}
