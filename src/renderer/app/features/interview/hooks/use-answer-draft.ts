import { useCallback, useEffect, useRef, useState } from "react";
import { saveDraft } from "../services/interview.service";

type TypingStats = { edits: number; largestInsert: number; firstEditMs: number | null };

const DRAFT_DELAY_MS = 400;
const FINAL_MINUTE_MS = 60_000;

// The typed answer for one question. Main keeps every draft, so auto-submit can send it, and
// the typing stats show whether it arrived as many small edits or one machine-paced insert.
export function useAnswerDraft(questionNumber: number, initialDraft: string, remainingMs: number) {
  const [answer, setAnswer] = useState(initialDraft);
  const latest = useRef(answer);
  const revision = useRef(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [savedText, setSavedText] = useState(initialDraft);
  const [shownAt] = useState(() => performance.now());
  const typing = useRef<TypingStats>({ edits: 0, largestInsert: 0, firstEditMs: null });

  const edit = (next: string) => {
    const stats = typing.current;
    stats.edits += 1;
    stats.largestInsert = Math.max(stats.largestInsert, next.length - answer.length);
    stats.firstEditMs ??= Math.round(performance.now() - shownAt);
    setAnswer(next);
  };

  const flushDraft = useCallback(() => {
    const request = ++revision.current;
    const text = latest.current;
    const save = async () => {
      try {
        await saveDraft({ questionNumber, text });
        if (revision.current !== request) return;
        setSaveFailed(false);
        setSavedText(text);
      } catch {
        if (revision.current === request) setSaveFailed(true);
      }
    };
    void save();
  }, [questionNumber]);

  useEffect(() => {
    latest.current = answer;
    const timer = setTimeout(flushDraft, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [answer, flushDraft]);

  const finalMinuteIn = remainingMs - FINAL_MINUTE_MS;
  useEffect(() => {
    if (finalMinuteIn <= 0) return undefined;
    const timer = setTimeout(flushDraft, finalMinuteIn);
    return () => clearTimeout(timer);
  }, [finalMinuteIn, flushDraft]);

  return {
    answer,
    // Choosing an option is one click, not typing, so it skips the stats.
    choose: setAnswer,
    edit,
    flushDraft,
    saveFailed,
    saved: answer === savedText,
    stats: () => ({ ...typing.current }),
  };
}
