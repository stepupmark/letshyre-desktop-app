import { useTranslation } from "react-i18next";
import { Kbd } from "@/components/ui/kbd";
import { emergencyKeys } from "@/lib/emergency-keys";

export function EmergencyNote() {
  const { t } = useTranslation();
  // The keys are drawn as key caps inside the translated sentence.
  const [before = "", after = ""] = t("interviewWindow.emergency", { keys: "\u0000" }).split(
    "\u0000",
  );
  return (
    <span>
      {before}
      <span className="inline-flex items-center gap-1 align-middle">
        {emergencyKeys()
          .split(" + ")
          .map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
      </span>
      {after}
    </span>
  );
}
