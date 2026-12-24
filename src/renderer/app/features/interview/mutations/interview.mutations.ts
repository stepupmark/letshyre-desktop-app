import { mutationOptions } from "@tanstack/react-query";
import {
  beginInterview,
  chooseMicrophone,
  closeApps,
  dismissWarning,
  exitInterview,
  finishInterview,
  retrySubmit,
  sendAnswer,
  signInAgain,
} from "../services/interview.service";
import { devicesQuery, interviewKeys } from "../queries/interview.queries";

export const beginMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.begin(), mutationFn: beginInterview });

export const answerMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.answer(), mutationFn: sendAnswer });

export const signInAgainMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.signInAgain(), mutationFn: signInAgain });

export const chooseMicrophoneMutation = () =>
  mutationOptions({
    mutationKey: interviewKeys.chooseMicrophone(),
    mutationFn: chooseMicrophone,
    onSuccess: (_data, microphoneId, _result, { client }) =>
      client.setQueryData(
        devicesQuery().queryKey,
        (devices) => devices && { ...devices, microphoneId },
      ),
  });

export const dismissWarningMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.dismissWarning(), mutationFn: dismissWarning });

export const closeAppsMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.closeApps(), mutationFn: closeApps });

export const exitMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.exit(), mutationFn: exitInterview });

export const finishMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.finish(), mutationFn: finishInterview });

export const retrySubmitMutation = () =>
  mutationOptions({ mutationKey: interviewKeys.retrySubmit(), mutationFn: retrySubmit });
