import type {
  AnswerInput,
  DraftInput,
  VoiceDraftInput,
  VoiceTake,
} from "@shared/interview/interview.schema";
import { httpStatus, isPermanentRefusal } from "@main/api/api-error";
import { record } from "@main/journal/event-journal";
import type { AnswerReply, InterviewApi, InterviewIds } from "@main/api/interview.api";

// Holds the answer the server has not taken yet, and drops it the moment the server does, so
// ending the interview never sends it again.
export const createAnswerOutbox = (api: InterviewApi) => {
  let draft: DraftInput | null = null;
  let voice: (VoiceTake & { questionNumber: number }) | null = null;
  let inFlight: Promise<unknown> | null = null;
  // The reply that finished the interview, when it arrived after something else had ended it.
  let completed: AnswerReply | null = null;

  const take = (questionNumber: number) =>
    voice?.questionNumber === questionNumber ? voice : null;

  const send = async (
    ids: InterviewIds,
    input: AnswerInput,
    questionNumber: number,
  ): Promise<AnswerReply> => {
    // Held first, so an answer that fails to send still goes with the submission.
    if (input.kind === "text") draft = { questionNumber, text: input.answer };
    else if (input.kind === "audio")
      voice = { audio: input.audio, mimeType: input.mimeType, questionNumber };
    const request = api.answer(ids, input, questionNumber);
    inFlight = request;
    try {
      const reply = await request;
      draft = null;
      voice = null;
      if (reply.completed) completed = reply;
      return reply;
    } finally {
      if (inFlight === request) inFlight = null;
    }
  };

  return {
    send,

    take,

    saveDraft: (input: DraftInput): void => {
      draft = input;
    },

    saveVoice: ({ questionNumber, take: next }: VoiceDraftInput): void => {
      voice = next ? { ...next, questionNumber } : null;
    },

    text: (questionNumber: number): string =>
      draft?.questionNumber === questionNumber ? draft.text : "",

    // Waits for an answer being sent, then sends a recorded take that never was. Resolves to the
    // reply that finished the interview, if one did. A take the server refuses for good is let
    // go, so it cannot hold back the rest of the submission.
    flush: async (
      ids: InterviewIds,
      questionNumber: number,
      waitMs: number,
    ): Promise<AnswerReply | null> => {
      if (inFlight) {
        const sent = inFlight.catch(() => undefined);
        let timer: NodeJS.Timeout | undefined;
        const limit = new Promise((resolve) => (timer = setTimeout(resolve, waitMs)));
        await Promise.race([sent, limit]);
        clearTimeout(timer);
      }
      const unsent = take(questionNumber);
      if (unsent && !completed) {
        const { audio, mimeType } = unsent;
        try {
          await send(ids, { kind: "audio", audio, mimeType }, questionNumber);
          record({ type: "interview.voiceSentOnSubmit" });
        } catch (error) {
          if (!isPermanentRefusal(error)) throw error;
          voice = null;
          record({
            type: "interview.answerRefused",
            question: questionNumber,
            status: httpStatus(error) ?? null,
          });
        }
      }
      return completed;
    },
  };
};
