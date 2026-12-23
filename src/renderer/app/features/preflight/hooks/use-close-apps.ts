import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { CloseOutcome } from "@shared/sentinel/close-plan";
import { closeApp } from "../services/preflight.service";
import { preflightKeys } from "../queries/preflight.queries";
import type { AppIssue } from "../lib/build-issues";

export type RowState = { status: "closing" } | { status: "done"; outcome: CloseOutcome | "error" };

// When one app has several processes, the row shows the worst result.
const WORST_FIRST = ["error", "accessDenied", "respawned", "stillRunning"] as const;

const isSuccess = (state: RowState) =>
  state.status === "done" && (state.outcome === "closed" || state.outcome === "alreadyGone");

// Closes apps one after another and remembers how each went, then lets the caller re-check.
// A new `scan` drops the successes, so an app that came back gets its Close button again.
export function useCloseApps(scan: unknown, onSettled: () => void) {
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [seenScan, setSeenScan] = useState(scan);
  if (scan !== seenScan) {
    setSeenScan(scan);
    setRows((all) =>
      Object.fromEntries(Object.entries(all).filter(([, state]) => !isSuccess(state))),
    );
  }
  const setRow = (key: string, state: RowState) => setRows((all) => ({ ...all, [key]: state }));

  const close = useMutation({
    mutationKey: preflightKeys.closeApps(),
    mutationFn: async (apps: readonly AppIssue[]) => {
      for (const app of apps) {
        setRow(app.key, { status: "closing" });
        const outcomes: (CloseOutcome | "error")[] = [];
        for (const target of app.targets) {
          outcomes.push(await closeApp(target).catch(() => "error" as const));
        }
        const outcome = WORST_FIRST.find((each) => outcomes.includes(each)) ?? "closed";
        setRow(app.key, { status: "done", outcome });
      }
    },
    onSettled,
  });

  const isClosed = (key: string) => {
    const row = rows[key];
    return row !== undefined && isSuccess(row);
  };

  return { rows, isClosed, close: close.mutate, isClosing: close.isPending };
}
