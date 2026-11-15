import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InterviewView } from "@shared/interview/interview-machine";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { beginInterview, exitInterview } from "../api/interview.api";

const FAILURE_COPY = {
  network: { title: "startFailed.network.title", description: "startFailed.network.description" },
  server: { title: "startFailed.server.title", description: "startFailed.server.description" },
  unavailable: {
    title: "startFailed.rejected.title",
    description: "startFailed.rejected.description",
  },
} as const;

const STRIKES = ["window", "people", "devices", "apps"] as const;

// The last screen before the clock starts. Leaving here uses no attempt.
export function PreStartScreen({ view }: { view: InterviewView }) {
  const { t } = useTranslation("interview");
  const { t: tDesktop } = useTranslation();
  const { t: tCommon } = useTranslation("common");
  const begin = useMutation({ mutationKey: ["interview", "begin"], mutationFn: beginInterview });
  const leave = useMutation({ mutationKey: ["interview", "exit"], mutationFn: exitInterview });
  const starting = view.phase === "starting" || begin.isPending;
  const failure = view.startFailure ? FAILURE_COPY[view.startFailure] : null;

  if (starting) {
    return (
      <div
        className="mx-auto flex max-w-xl flex-col items-center gap-4 py-24 text-center"
        role="status"
      >
        <LoaderCircle aria-hidden className="size-8 animate-spin text-primary" />
        <h1 className="text-2xl font-semibold">{tCommon("initialLoading.heading")}</h1>
        <p className="text-muted-foreground">{tCommon("initialLoading.description")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t("preStart.rules.title")}</h1>
        <p className="text-muted-foreground">{t("preStart.rules.intro")}</p>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("preStart.rules.strikesTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {STRIKES.map((key) => (
            <li key={key}>{t(`preStart.rules.strikes.${key}`)}</li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t("preStart.rules.limitsTitle")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm">
          <li>{t("preStart.rules.limits.strikes", { max: view.maxStrikes })}</li>
          <li>{t("preStart.rules.limits.network", { max: view.maxDisconnects })}</li>
        </ul>
      </section>

      {failure && (
        <Alert>
          <strong className="block">{tCommon(failure.title)}</strong>
          {tCommon(failure.description)}
        </Alert>
      )}

      <p className="text-sm text-muted-foreground">{tDesktop("interviewWindow.beginNote")}</p>
      <div className="flex justify-between gap-3">
        <Button variant="ghost" disabled={leave.isPending} onClick={() => leave.mutate()}>
          {tDesktop("interviewWindow.leave")}
        </Button>
        <Button onClick={() => begin.mutate()}>
          {failure ? tCommon("startFailed.retry") : tDesktop("interviewWindow.begin")}
        </Button>
      </div>
    </div>
  );
}
