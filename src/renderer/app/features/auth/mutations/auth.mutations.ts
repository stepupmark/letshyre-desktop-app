import { mutationOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { login, logout } from "../services/auth.service";
import { saveNewPassword, sendResetCode, verifyResetCode } from "../services/password.service";
import { authKeys } from "../queries/auth.queries";

export const loginMutation = () =>
  mutationOptions({ mutationKey: authKeys.login(), mutationFn: login });

export const logoutMutation = () =>
  mutationOptions({ mutationKey: authKeys.logout(), mutationFn: logout });

export const removeLocalDataMutation = () =>
  mutationOptions({
    mutationKey: authKeys.removeLocalData(),
    mutationFn: () => invoke("app.removeLocalData"),
  });

export const sendResetCodeMutation = () =>
  mutationOptions({ mutationKey: [...authKeys.password(), "sendCode"], mutationFn: sendResetCode });

export const verifyResetCodeMutation = () =>
  mutationOptions({ mutationKey: [...authKeys.password(), "verify"], mutationFn: verifyResetCode });

export const saveNewPasswordMutation = () =>
  mutationOptions({ mutationKey: [...authKeys.password(), "save"], mutationFn: saveNewPassword });
