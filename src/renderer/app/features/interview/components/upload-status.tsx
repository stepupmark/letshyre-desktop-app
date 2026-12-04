import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadProgressQuery } from "../queries/interview.queries";

// The recording keeps uploading after the score shows; quitting early only delays it.
export function UploadStatus() {
  const { t } = useTranslation();
  const progress = useQuery(uploadProgressQuery());
  const [hadPending, setHadPending] = useState(false);
  const pending = progress.data?.pending ?? 0;
  const total = progress.data?.total ?? 0;
  const failed = progress.data?.failed ?? 0;
  if (pending > 0 && !hadPending) setHadPending(true);

  if (pending === 0) {
    if (failed > 0)
      return (
        <p role="status" className="text-sm text-destructive">
          {t("interviewWindow.uploadIncomplete")}
        </p>
      );
    return hadPending ? (
      <p role="status" className="text-sm text-muted-foreground">
        {t("interviewWindow.uploaded")}
      </p>
    ) : null;
  }
  return (
    <div role="status" className="flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm">
      <p>{t("interviewWindow.uploading", { count: pending })}</p>
      {failed > 0 && <p className="text-destructive">{t("interviewWindow.uploadIncomplete")}</p>}
      {total > 0 && (
        <progress
          aria-label={t("interviewWindow.uploadProgress")}
          className="h-2 w-full accent-primary [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-(--duration-page)"
          max={total}
          value={Math.max(0, total - pending)}
        />
      )}
    </div>
  );
}
