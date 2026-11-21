import { UNSUPPORTED, type ContractApi } from "@main/api/contract.api";
import { markJournalUploaded, readJournal, record } from "@main/journal/event-journal";
import { logger } from "@main/platform/logger";
import { listEvidence } from "./evidence-store";

// After submit the server gets this run's journal and the strike frames; the local copies
// go once it has them.
export const uploadAfterSubmit = async (
  contract: ContractApi,
  sessionId: string,
  interviewId: string,
) => {
  try {
    const ids = { sessionId, interviewId };
    const journal = await contract.uploadJournal(ids, await readJournal());
    if (journal !== UNSUPPORTED) await markJournalUploaded();
    for (const frame of await listEvidence(sessionId)) {
      const jpeg = await frame.read();
      if (!jpeg) continue;
      if ((await contract.uploadEvidence(sessionId, frame.name, jpeg)) === UNSUPPORTED) break;
      await frame.remove();
    }
    record({ type: "interview.reviewUploaded" });
  } catch (error) {
    logger.warn("post-submit upload failed; kept on this computer", error);
  }
};
