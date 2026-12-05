import {
  VIOLATION_CODES,
  type RuleMode,
  type ViolationCode,
} from "@shared/interview/violation-policy";
import type { InterviewRules } from "@shared/setup/setup.schema";
import { UNSUPPORTED, type ContractApi, type ServerRules } from "@main/api/contract.api";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { DEFAULT_INTERVIEW_RULES, interviewDurationMs } from "./interview-rules";

export type EffectiveRules = {
  rules: InterviewRules;
  durationMs: number;
  modes: Partial<Record<ViolationCode, RuleMode>>;
  roleChangeAllowed: boolean;
};

// Signals that assistive technology sets off; an accommodation turns them into flags.
const ASSISTIVE_CODES: readonly ViolationCode[] = ["screen_reader", "injected_input"];

const isCode = (code: string): code is ViolationCode =>
  (VIOLATION_CODES as readonly string[]).includes(code);

export const mergeRules = (server: ServerRules | null, isPackaged: boolean): EffectiveRules => {
  const rules: InterviewRules = {
    strikes: server?.strikes ?? DEFAULT_INTERVIEW_RULES.strikes,
    disconnects: server?.disconnects ?? DEFAULT_INTERVIEW_RULES.disconnects,
    faceInARow: server?.face_in_a_row ?? DEFAULT_INTERVIEW_RULES.faceInARow,
    faceTotal: server?.face_total ?? DEFAULT_INTERVIEW_RULES.faceTotal,
    heldSeconds: server?.held_seconds ?? DEFAULT_INTERVIEW_RULES.heldSeconds,
  };
  const base = server?.duration_minutes
    ? server.duration_minutes * 60_000
    : interviewDurationMs(isPackaged);
  const multiplier = server?.accommodations?.time_multiplier ?? 1;
  const modes: Partial<Record<ViolationCode, RuleMode>> = {
    screen_reader: "flag",
    injected_input: "flag",
  };
  for (const [code, mode] of Object.entries(server?.rule_modes ?? {})) {
    if (isCode(code)) modes[code] = mode;
  }
  if (server?.accommodations?.assistive_technology) {
    for (const code of ASSISTIVE_CODES) modes[code] = "flag";
  }
  return {
    rules,
    durationMs: Math.round(base * multiplier),
    modes,
    roleChangeAllowed: server?.allow_role_change === true,
  };
};

// The server's thresholds when it has them, the built-in ones when it does not. Read on
// the rules step, so the numbers shown are the ones the interview enforces.
export const createRulesSource = (
  api: ContractApi,
  isPackaged: boolean,
  getSessionId: () => number,
) => {
  let cached: { sessionId: number; policy: ServerRules | typeof UNSUPPORTED } | null = null;
  let request = 0;
  let pending: { sessionId: number; work: Promise<void> } | null = null;
  const refresh = (): Promise<void> => {
    const sessionId = getSessionId();
    if (pending?.sessionId === sessionId) return pending.work;
    if (cached?.sessionId === sessionId && cached.policy === UNSUPPORTED) return Promise.resolve();
    const id = ++request;
    const work = (async () => {
      try {
        const fetched = await api.rules();
        if (sessionId !== getSessionId() || id !== request) return;
        cached = { sessionId, policy: fetched };
        if (fetched !== UNSUPPORTED) record({ type: "rules.loaded" });
      } catch (error) {
        logger.warn("rules fetch failed; using the last known rules", error);
      }
    })().finally(() => {
      if (id === request) pending = null;
    });
    pending = { sessionId, work };
    return work;
  };
  return {
    refresh,
    prepare: (): Promise<void> => {
      const sessionId = getSessionId();
      if (pending?.sessionId === sessionId) return pending.work;
      return cached?.sessionId === sessionId ? Promise.resolve() : refresh();
    },
    current: (): EffectiveRules =>
      mergeRules(
        cached?.sessionId === getSessionId() && cached.policy !== UNSUPPORTED
          ? cached.policy
          : null,
        isPackaged,
      ),
  };
};

export type RulesSource = ReturnType<typeof createRulesSource>;
