import { useQuery } from "@tanstack/react-query";
import { Circle, CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { uploadProgressQuery } from "../queries/interview.queries";

type StepState = "pending" | "active" | "done" | "failed";

const ICONS = {
  pending: Circle,
  active: LoaderCircle,
  done: CircleCheck,
  failed: TriangleAlert,
} as const;

function Step({ state, label, detail }: { state: StepState; label: string; detail: string }) {
  const Icon = ICONS[state];
  return (
    <li
      aria-current={state === "active" ? "step" : undefined}
      className={cn(
        "flex items-center gap-3 py-3.5",
        state === "pending" && "text-muted-foreground",
        state === "active" && "font-medium",
        state === "failed" && "font-medium text-destructive",
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "size-4.5 shrink-0",
          state === "active" && "animate-spin text-primary",
          state === "done" && "text-success",
        )}
      />
      <span className="flex-1">{label}</span>
      <span className="shrink-0 font-figures text-muted-foreground">{detail}</span>
    </li>
  );
}

export function SubmitSteps({ failed }: { failed: boolean }) {
  const { t } = useTranslation("interview");
  const upload = useQuery(uploadProgressQuery()).data;
  const pending = upload?.pending ?? 0;
  const uploadState: StepState =
    (upload?.failed ?? 0) > 0 ? "failed" : pending > 0 ? "active" : "done";

  return (
    <ol className="mt-5 flex w-full flex-col divide-y text-sm">
      <Step
        state={failed ? "failed" : "active"}
        label={t("submitSteps.answers")}
        detail={failed ? t("submitSteps.waiting") : t("submitSteps.inProgress")}
      />
      {(upload?.total ?? 0) > 0 && (
        <Step
          state={uploadState}
          label={t("submitSteps.recording")}
          detail={
            uploadState === "active"
              ? t("submitSteps.partsLeft", { count: pending })
              : uploadState === "done"
                ? t("autoSubmitLoader.done")
                : t("submitSteps.incomplete")
          }
        />
      )}
      <Step state="pending" label={t("submitSteps.score")} detail={t("submitSteps.next")} />
    </ol>
  );
}
