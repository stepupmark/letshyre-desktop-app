import { IpcError } from "@shared/ipc/result";
import { toIpcError } from "@main/api/api-error";
import type { ScorecardApi } from "@main/api/scorecard.api";
import type { AuthManager } from "@main/auth/auth-manager";
import type { IpcHandlers } from "@main/ipc/ipc-router";
import { logger } from "@main/platform/logger";

type ScorecardChannel = "scorecards.list" | "scorecards.get" | "scorecards.audio";

// The page caches and prefetches cards, so any recent one may ask for a recording.
const CARDS_KEPT = 10;

const orIpcError = async <T>(work: Promise<T>): Promise<T> => {
  try {
    return await work;
  } catch (error) {
    throw toIpcError(error);
  }
};

export const createScorecardHandlers = (
  api: ScorecardApi,
  auth: AuthManager,
): Pick<IpcHandlers, ScorecardChannel> => {
  // Recording URLs by card, for the candidate who opened them; the page asks by question number.
  let recordings = { sessionId: -1, cards: new Map<string, (string | null)[]>() };

  const signedIn = () => {
    const user = auth.getUser();
    if (!user) throw new IpcError("UNAUTHENTICATED");
    return user;
  };

  const remember = (sessionId: number, id: string, audio: (string | null)[]) => {
    if (recordings.sessionId !== sessionId) recordings = { sessionId, cards: new Map() };
    const { cards } = recordings;
    cards.delete(id);
    cards.set(id, audio);
    const oldest = cards.keys().next().value;
    if (cards.size > CARDS_KEPT && oldest !== undefined) cards.delete(oldest);
  };

  const card = async (id: string) => {
    signedIn();
    const sessionId = auth.getSessionId();
    const parsed = await orIpcError(api.get(id));
    if (sessionId !== auth.getSessionId()) throw new IpcError("WRONG_STATE");
    remember(sessionId, id, parsed.audio);
    return parsed;
  };

  return {
    "scorecards.list": async () => {
      signedIn();
      return orIpcError(api.list());
    },

    "scorecards.get": async ({ id }) => (await card(id)).report,

    "scorecards.audio": async ({ id, index }) => {
      signedIn();
      const sessionId = auth.getSessionId();
      const known = recordings.sessionId === sessionId ? recordings.cards.get(id) : undefined;
      const url = (known ?? (await card(id)).audio)[index];
      if (!url) throw new IpcError("BAD_INPUT");
      const audio = await api.audio(url).catch((error: unknown) => {
        logger.warn("spoken answer failed to load", error);
        return null;
      });
      if (sessionId !== auth.getSessionId()) throw new IpcError("WRONG_STATE");
      if (!audio) throw new IpcError("SERVER");
      return audio;
    },
  };
};
