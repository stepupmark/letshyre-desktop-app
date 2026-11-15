import { queryOptions } from "@tanstack/react-query";
import type { AnswerInput } from "@shared/interview/interview.schema";
import { invoke } from "@/lib/ipc-client";

export const interviewQuery = () =>
  queryOptions({
    queryKey: ["interview"],
    queryFn: () => invoke("interview.get"),
    // Main pushes every change; a refetch would only race it.
    staleTime: "static",
    retry: false,
  });

export const beginInterview = () => invoke("interview.begin");

export const sendAnswer = (input: AnswerInput) => invoke("interview.answer", input);

export const saveDraft = (text: string) => invoke("interview.saveDraft", text);

export const dismissWarning = () => invoke("interview.dismissWarning");

export const retrySubmit = () => invoke("interview.retrySubmit");

export const exitInterview = () => invoke("interview.exit");

export const finishInterview = () => invoke("interview.finish");
