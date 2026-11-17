import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { RoleChoice } from "@shared/setup/setup.schema";
import { profileQuery } from "@/features/dashboard";
import { useAdvance } from "@/features/setup";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { chooseRole, lookupRole } from "../api/role.api";
import { roleErrorKey } from "../lib/role-errors";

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
  const [stage, setStage] = useState<Stage | null>(null);
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState(false);
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("rules");

  const lookup = useMutation({
    mutationKey: ["role", "lookup"],
    mutationFn: lookupRole,
    onSuccess: (result, asked) =>
      setStage(
        result.kind === "clarify"
          ? { name: "clarify", asked, suggestions: result.suggestions }
          : { name: "skills", role: result.role, skills: result.skills },
      ),
  });
  const choose = useMutation({
    mutationKey: ["role", "choose"],
    mutationFn: (choice: RoleChoice) => chooseRole(choice),
    onSuccess: () => advance(),
  });

  if (profile.isPending) return null;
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
  const current: Stage = stage ?? (assignedRole ? { name: "confirm" } : { name: "input" });
  const errorKey = lookup.isError
    ? roleErrorKey(lookup.error)
    : choose.isError
      ? roleErrorKey(choose.error)
      : refusalKey;
  const isBusy = lookup.isPending || choose.isPending || isAdvancing;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">
        {t("role.titleMain")} {t("role.titleAccent")}
      </h1>

      {current.name === "confirm" && assignedRole && (
        <div className="flex flex-col gap-5">
          <p className="text-lg">{t("role.confirmQuestion", { role: assignedRole })}</p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" disabled={isBusy} onClick={() => setStage({ name: "input" })}>
              {t("role.no")}
            </Button>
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
            setInputError(!role);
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
              aria-invalid={inputError}
              onChange={(event) => setDraft(event.target.value)}
            />
            {inputError && <p className="text-sm text-destructive">{t("role.roleRequired")}</p>}
          </div>
          <div className="flex justify-end">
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
        </div>
      )}

      {current.name === "skills" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">
              {t("role.skillsTitle", { role: current.role })}
            </h2>
            <p className="text-sm text-muted-foreground">{t("role.skillsSub")}</p>
          </div>
          {current.skills.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {current.skills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-md bg-accent px-3 py-1 text-sm text-accent-foreground"
                >
                  {skill}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("role.noSkillsListed")}</p>
          )}
          <div className="flex justify-end">
            <Button
              disabled={isBusy}
              onClick={() =>
                choose.mutate({ custom: true, role: current.role, skills: current.skills })
              }
            >
              {t("languageSelection.continue")}
            </Button>
          </div>
        </div>
      )}

      {errorKey && <Alert>{t(errorKey)}</Alert>}
    </div>
  );
}
