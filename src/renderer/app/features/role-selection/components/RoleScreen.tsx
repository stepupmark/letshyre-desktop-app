import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RoleChoice } from "@shared/setup/setup.schema";
import { profileQuery } from "@/features/profile";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chooseRole, lookupRole, rolePolicyQuery } from "../api/role.api";
import { roleErrorKey } from "../lib/role-errors";
import { SkillsStage } from "./SkillsStage";
import { PageTitle } from "@/components/ui/page-title";

type Stage =
  | { name: "confirm" }
  | { name: "input" }
  | { name: "clarify"; asked: string; suggestions: string[] }
  | { name: "skills"; role: string; skills: string[] };

export function RoleScreen() {
  const { t } = useTranslation();
  const inputId = useId();
  const profile = useQuery(profileQuery());
  const assignedRole = profile.data?.role ?? null;
  // Locked until the server says otherwise; main refuses a change either way.
  const canChange = useQuery(rolePolicyQuery()).data?.canChange === true;
  const [stage, setStage] = useState<Stage | null>(null);
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState<"role.roleRequired" | "role.invalidRole" | null>(
    null,
  );
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("rules");

  const lookup = useMutation({
    mutationKey: ["role", "lookup"],
    mutationFn: lookupRole,
    onSuccess: (result, asked) => {
      if (result.kind === "invalid") {
        setInputError("role.invalidRole");
        setStage({ name: "input" });
      } else if (result.kind === "clarify") {
        setStage({ name: "clarify", asked, suggestions: result.suggestions });
      } else {
        setStage({ name: "skills", role: result.role, skills: result.skills });
      }
    },
  });
  const choose = useMutation({
    mutationKey: ["role", "choose"],
    mutationFn: (choice: RoleChoice) => chooseRole(choice),
    onSuccess: () => advance(),
  });

  if (profile.isPending) {
    return (
      <p className="flex items-center gap-2 text-muted-foreground" role="status">
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
        {t("role.loading")}
      </p>
    );
  }
  // Without the profile there is no telling whether a role was assigned, so the custom-role
  // form must not stand in for it.
  if (profile.isError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert>{t("role.profileFailed")}</Alert>
        <Button disabled={profile.isFetching} onClick={() => void profile.refetch()}>
          {profile.isFetching && <LoaderCircle aria-hidden className="animate-spin" />}
          {t("role.retry")}
        </Button>
      </div>
    );
  }

  const first: Stage = assignedRole ? { name: "confirm" } : { name: "input" };
  const current: Stage = stage ?? first;
  // An old error belongs to the stage it happened on.
  const go = (next: Stage) => {
    lookup.reset();
    choose.reset();
    setInputError(null);
    setStage(next);
  };
  const back = () => go(current.name === "input" ? first : { name: "input" });
  const errorKey = lookup.isError
    ? roleErrorKey(lookup.error)
    : choose.isError
      ? roleErrorKey(choose.error)
      : refusalKey;
  const isBusy = lookup.isPending || choose.isPending || isAdvancing;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>
        {t("role.titleMain")} {t("role.titleAccent")}
      </PageTitle>

      {current.name === "confirm" && assignedRole && (
        <div className="flex flex-col gap-5">
          <p className="text-lg">{t("role.confirmQuestion", { role: assignedRole })}</p>
          {!canChange && <p className="text-sm text-muted-foreground">{t("role.lockedNote")}</p>}
          <div className="flex justify-end gap-3">
            {canChange && (
              <Button variant="outline" disabled={isBusy} onClick={() => go({ name: "input" })}>
                {t("role.no")}
              </Button>
            )}
            <Button disabled={isBusy} onClick={() => choose.mutate({ custom: false })}>
              {isBusy && <LoaderCircle aria-hidden className="animate-spin" />}
              {isBusy ? t("role.loading") : t("role.yes")}
            </Button>
          </div>
        </div>
      )}

      {current.name === "input" && (
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const role = draft.trim();
            setInputError(role ? null : "role.roleRequired");
            if (role) lookup.mutate(role);
          }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">{t("role.inputTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("role.inputSub")}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>{t("role.inputLabel")}</Label>
            <Input
              id={inputId}
              value={draft}
              maxLength={120}
              placeholder={t("role.inputPlaceholder")}
              aria-invalid={inputError !== null}
              onChange={(event) => setDraft(event.target.value)}
            />
            {inputError && <p className="text-sm text-destructive">{t(inputError)}</p>}
          </div>
          <div className="flex justify-between gap-3">
            {assignedRole ? (
              <Button type="button" variant="outline" disabled={isBusy} onClick={back}>
                {t("role.back")}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={isBusy}>
              {lookup.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
              {lookup.isPending ? t("role.checkingRole") : t("role.continueToInterview")}
            </Button>
          </div>
        </form>
      )}

      {current.name === "clarify" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">
              {t("role.clarifyTitle", { role: current.asked })}
            </h2>
            <p className="text-sm text-muted-foreground">{t("role.clarifySub")}</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {current.suggestions.map((suggestion) => (
              <li key={suggestion}>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  disabled={isBusy}
                  onClick={() => lookup.mutate(suggestion)}
                >
                  {suggestion}
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="outline" className="self-start" disabled={isBusy} onClick={back}>
            {t("role.back")}
          </Button>
        </div>
      )}

      {current.name === "skills" && (
        <SkillsStage
          key={current.role}
          role={current.role}
          skills={current.skills}
          isBusy={isBusy}
          onBack={back}
          onConfirm={(skills) => choose.mutate({ custom: true, role: current.role, skills })}
        />
      )}

      {errorKey && <Alert>{t(errorKey)}</Alert>}
    </div>
  );
}
