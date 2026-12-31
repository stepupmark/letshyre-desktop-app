import { useEffect, useState } from "react";
import { subscribe } from "@/lib/ipc-client";

// How much of a voice answer has left the computer, or null when there is nothing to measure.
export function useSendProgress(questionNumber: number): number | null {
  const [sent, setSent] = useState<number | null>(null);
  useEffect(
    () =>
      subscribe("interview.sending", (event) => {
        if (event.questionNumber === questionNumber) setSent(event.sent);
      }),
    [questionNumber],
  );
  return sent === null || sent >= 1 ? null : sent;
}
