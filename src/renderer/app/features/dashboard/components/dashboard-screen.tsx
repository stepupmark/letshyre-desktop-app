import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { PageBody } from "@/features/account";
import { PageTitle } from "@/components/page-title";
import { useSessionStore } from "@/features/session";
import { HAS_LANGUAGE_CHOICE, useAdvance } from "@/features/setup";
import { UpdateBanner } from "@/features/update";
import { profileQuery } from "@/features/profile";
import { practiceModeMutation } from "../mutations/dashboard.mutations";
import { firstNameOf } from "../lib/first-name";
import { ComputerCheck } from "./computer-check";
import { InterviewPanel } from "./interview-panel";
import { KeystoreWarning } from "./keystore-warning";
import { PracticePanel } from "./practice-panel";

export function DashboardScreen() {
  const { t } = useTranslation();
  const user = useSessionStore((state) => state.snapshot.user);
  const navigate = useNavigate();
  const profile = useQuery(profileQuery());
  const canInterview =
    (profile.data?.attempts?.remaining ?? 0) > 0 &&
    !profile.isError &&
    profile.data?.profileComplete === true;
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("security");
  const start = useMutation({
    ...practiceModeMutation(),
    onSuccess: (_result, practice) => {
      if (!practice && !canInterview) return;
      if (HAS_LANGUAGE_CHOICE) void navigate("/setup/language");
      else advance(undefined, () => void navigate("/setup/security"));
    },
  });
  const isStarting = start.isPending || isAdvancing;

  if (!user) return null;
  const firstName = firstNameOf(user.name);
  const failure = refusalKey ?? (start.isError ? "dashboard.startFailed" : null);

  return (
    <PageBody>
      <PageTitle size="step" className="mb-2 wrap-break-word">
        {firstName ? t("dashboard.welcomeName", { name: firstName }) : t("dashboard.welcome")}
      </PageTitle>
      <UpdateBanner />
      <KeystoreWarning />
      <InterviewPanel
        name={user.name}
        disabled={!canInterview || isStarting}
        starting={isStarting && start.variables === false}
        error={failure && t(failure)}
        onStart={() => start.mutate(false)}
      />
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_17.5rem] lg:grid-cols-[minmax(0,1fr)_20rem] short:gap-3 cramped:grid-cols-1">
        <ComputerCheck />
        <PracticePanel
          disabled={isStarting}
          starting={isStarting && start.variables === true}
          onStart={() => start.mutate(true)}
        />
      </div>
    </PageBody>
  );
}
