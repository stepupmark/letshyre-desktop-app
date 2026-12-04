import { mutationOptions } from "@tanstack/react-query";
import { setMotionPreference, setTextSize } from "../services/display.service";
import { displayKeys } from "../queries/display.queries";

export const setTextSizeMutation = () =>
  mutationOptions({ mutationKey: [...displayKeys.textSize(), "set"], mutationFn: setTextSize });

export const setMotionMutation = () =>
  mutationOptions({
    mutationKey: [...displayKeys.motion(), "set"],
    mutationFn: setMotionPreference,
  });
