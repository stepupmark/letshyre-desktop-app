import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { CurrentRole } from "@shared/setup/setup.schema";
import { useAdvance } from "@/features/setup";
import { chooseRoleMutation, lookupRoleMutation } from "../mutations/role.mutations";
import { roleErrorKey, type RoleInputError } from "../lib/role-errors";

export type Stage =
  | { name: "confirm" }
  | { name: "input" }
  | { name: "clarify"; asked: string; suggestions: string[] }
  | { name: "skills"; role: string; skills: string[] };

// The role step's stages, the candidate's answers in each, and the calls that move between them.
export function useRoleFlow(assignedRole: string | null, held: CurrentRole | undefined) {
  const [stage, setStage] = useState<Stage | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [draftState, setDraft] = useState<string | null>(null);
  const [picked, setPicked] = useState("");
  const [keptState, setKept] = useState<string[] | null>(null);
  const custom = held?.choice?.custom ? held.choice : null;
  const draft = draftState ?? custom?.role ?? "";
  const kept = keptState ?? custom?.skills ?? [];
  const [inputError, setInputError] = useState<RoleInputError | null>(null);
  const { advance, refusalKey, isPending: isAdvancing } = useAdvance("rules");

  const move = (next: Stage, towards: 1 | -1 = 1) => {
    setDirection(towards);
    setStage(next);
  };

  const lookup = useMutation({
    ...lookupRoleMutation(),
    onSuccess: (result, role) => {
      if (result.kind === "invalid") {
        setInputError("role.invalidRole");
        move({ name: "input" });
      } else if (result.kind === "clarify") {
        setPicked("");
        move({ name: "clarify", asked: role, suggestions: result.suggestions });
      } else {
        setDraft(result.role);
        setKept(result.skills);
        move({ name: "skills", role: result.role, skills: result.skills });
      }
    },
  });
  const choose = useMutation({ ...chooseRoleMutation(), onSuccess: () => advance() });

  const start: Stage = assignedRole ? { name: "confirm" } : { name: "input" };
  const first: Stage = custom
    ? {
        name: "skills",
        role: custom.role,
        skills: held?.options.length ? held.options : custom.skills,
      }
    : start;
  const current = stage ?? first;

  // An old error belongs to the stage it happened on.
  const go = (next: Stage, towards: 1 | -1 = 1) => {
    lookup.reset();
    choose.reset();
    setInputError(null);
    move(next, towards);
  };

  const submitDraft = () => {
    const role = draft.trim();
    setInputError(role ? null : "role.roleRequired");
    if (role) lookup.mutate(role);
  };

  return {
    current,
    direction,
    draft,
    // A new search makes the matches and skills under the field stale.
    setDraft: (value: string) => {
      setDraft(value);
      setInputError(null);
      if (lookup.isError) lookup.reset();
      if (current.name === "clarify" || current.name === "skills") move({ name: "input" }, -1);
    },
    lookUpExample: (role: string) => {
      setDraft(role);
      setInputError(null);
      lookup.mutate(role);
    },
    picked,
    setPicked,
    kept,
    setKept,
    inputError,
    submitDraft,
    go,
    back: () => go(start, -1),
    lookUp: lookup.mutate,
    isLookingUp: lookup.isPending,
    choose: choose.mutate,
    // Busy from the choice until the advance answers, so "Yes" can't be sent twice.
    isBusy:
      lookup.isPending || choose.isPending || isAdvancing || (choose.isSuccess && !refusalKey),
    errorKey: lookup.isError
      ? roleErrorKey(lookup.error)
      : choose.isError
        ? roleErrorKey(choose.error)
        : refusalKey,
  };
}
