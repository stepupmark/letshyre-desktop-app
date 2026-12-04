import { mutationOptions } from "@tanstack/react-query";
import {
  beginInterview,
  dismissWarning,
  exitInterview,
  finishInterview,
  retrySubmit,
  sendAnswer,
} from "../services/interview.service";
import { interviewKeys } from "../queries/interview.queries";

export const beginMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.begin(), mutationFn: beginInterview });

export const answerMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.answer(), mutationFn: sendAnswer });

export const dismissWarningMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.dismissWarning(), mutationFn: dismissWarning });

export const exitMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.exit(), mutationFn: exitInterview });

export const finishMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.finish(), mutationFn: finishInterview });

export const retrySubmitMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.retrySubmit(), mutationFn: retrySubmit });
