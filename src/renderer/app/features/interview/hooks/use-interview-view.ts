import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { InterviewView } from "@shared/interview/interview-machine";
import { subscribe } from "@/lib/ipc-client";
import { interviewQuery } from "../queries/interview.queries";

// Main's interview state, kept current by its push events. `receivedAt` anchors the
// countdown, which main sends as time left rather than a wall-clock deadline.
export function useInterviewView() {
  const queryClient = useQueryClient();
  const query = useQuery(interviewQuery());
  const [receivedAt, setReceivedAt] = useState(() => performance.now());

  useEffect(
    () =>
      subscribe("interview.changed", (view: InterviewView) => {
        queryClient.setQueryData(interviewQuery().queryKey, view);
        setReceivedAt(performance.now());
      }),
    [queryClient],
  );

  return { view: query.data, isError: query.isError, receivedAt };
}
