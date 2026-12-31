import type {
  AnswerInput,
  DraftInput,
  VoiceDraftInput,
  VoiceTake,
} from "@shared/interview/interview.schema";
import { record } from "@main/journal/event-journal";
import type {
  AnswerReply,
  InterviewApi,
  InterviewIds,
  SubmitReply,
  UnsentAnswer,
} from "@main/api/interview.api";

// Holds the answer the server has not taken yet, and drops it the moment the server does, so
// ending the interview never sends it again.
export const createAnswerOutbox = (api: InterviewApi) => {
  let draft: DraftInput | null = null;
  let voice: (VoiceTake & { questionNumber: number }) | null = null;
  let inFlight: Promise<unknown> | null = null;
  // The reply that finished the interview, when it arrived after something else had ended it.
  let completed: AnswerReply | null = null;
  let acceptedQuestion: number | null = null;

  const take = (questionNumber: number) =>
    voice?.questionNumber === questionNumber ? voice : null;

  const send = async (
    ids: InterviewIds,
    input: AnswerInput,
    questionNumber: number,
    onSent: (fraction: number) => void,
  ): Promise<AnswerReply> => {
    // Held first, so an answer that fails to send still goes with the submission.
    if (input.kind === "text") draft = { questionNumber, text: input.answer };
    else if (input.kind === "audio")
      voice = { audio: input.audio, mimeType: input.mimeType, questionNumber };
    const request = api.answer(ids, input, questionNumber, onSent);
    inFlight = request;
    try {
      const reply = await request;
      draft = null;
      voice = null;
      acceptedQuestion = questionNumber;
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

    isAccepted: (questionNumber: number): boolean => acceptedQuestion === questionNumber,

    text: (questionNumber: number): string =>
      draft?.questionNumber === questionNumber ? draft.text : "",

    // Waits for an answer already being sent. Resolves to the reply that finished the interview,
    // if one did.
    settle: async (waitMs: number): Promise<AnswerReply | null> => {
      if (inFlight) {
        const sent = inFlight.catch(() => undefined);
        let timer: NodeJS.Timeout | undefined;
        const limit = new Promise((resolve) => (timer = setTimeout(resolve, waitMs)));
        await Promise.race([sent, limit]);
        clearTimeout(timer);
      }
      return completed;
    },
  };
};

// Tells a reviewer what became of a take that was still unsent when the interview ended.
export const recordSubmittedTake = (
  unsent: UnsentAnswer,
  { audioRefused }: SubmitReply,
  question: number,
): void => {
  if (typeof unsent === "string") return;
  record(
    audioRefused === undefined
      ? { type: "interview.voiceSentOnSubmit", question, bytes: unsent.audio.byteLength }
      : { type: "interview.answerRefused", question, status: audioRefused },
  );
};
