import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { wasRestored } from "../api/interview.queries";

const SHOWN_MS = 5000;

// After the page crashed and was reloaded mid-interview, so the candidate knows nothing was lost.
export function RestoredNotice() {
  const { t } = useTranslation();
  const [shown, setShown] = useState(wasRestored);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <p
      role="status"
      className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-lg border bg-card px-4 py-2.5 text-sm font-medium"
    >
      <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
      {t("interviewWindow.restored")}
    </p>
  );
}
