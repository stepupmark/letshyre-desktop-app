import {
  initialSession,
  reduceSession,
  type SessionEvent,
  type SessionSnapshot,
} from "@shared/session/session-machine";
import { record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { noteLockFailure } from "@main/lockdown/failure-watch";
import { broadcast } from "@main/windows/window-registry";

type Listener = (next: SessionSnapshot, prev: SessionSnapshot) => void;

let state: SessionSnapshot = initialSession;
const listeners = new Set<Listener>();

export const getSession = (): SessionSnapshot => state;

export const onSessionChange = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Returns false when the machine refused the event.
export const dispatchSession = (event: SessionEvent): boolean => {
  const prev = state;
  const next = reduceSession(prev, event);
  if (next === prev) {
    record({ type: "session.refused", event: event.type, step: prev.step });
    return false;
  }
  state = next;
  record({ type: `session.${event.type}`, step: next.step });
  // One failing listener must not stop the others or leave the pages a step behind.
  for (const listener of listeners) {
    try {
      listener(next, prev);
    } catch (error) {
      logger.error(`session listener failed on ${next.step}`, error);
      noteLockFailure();
    }
  }
  broadcast("session.changed", next, next.step === "locked" ? "setup" : undefined);
  return true;
};
