import { create } from "zustand";
import type { GuardState } from "@shared/policy/guard-machine";

type GuardStore = { guard: GuardState; setGuard: (guard: GuardState) => void };

// A mirror of main's guard; main decides whether a step may continue.
export const useGuardStore = create<GuardStore>()((set) => ({
  guard: { status: "clear", issues: [] },
  setGuard: (guard) => set({ guard }),
}));
