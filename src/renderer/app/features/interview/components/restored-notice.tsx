import { CircleCheck } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { wasRestored } from "../queries/interview.queries";

const SHOWN_MS = 5000;

// After the page crashed and was reloaded mid-interview, so the candidate knows nothing was lost.
export function RestoredNotice() {
  const { t } = useTranslation();
  const [shown, setShown] = useState(wasRestored);
  useEffect(() => {
    if (!shown) return undefined;
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <Notice
      role="status"
      tone="success"
      icon={CircleCheck}
      className="pointer-events-auto max-w-xl animate-in duration-(--duration-slow) ease-out fade-in-0 slide-in-from-top-2"
    >
      {t("interviewWindow.restored")}
    </Notice>
  );
}
