import { mutationOptions } from "@tanstack/react-query";
import { invoke } from "@/lib/ipc-client";
import { login, logout } from "./auth.api";
import { saveNewPassword, sendResetCode, verifyResetCode } from "./password.api";

export const authKeys = {
  all: ["auth"] as const,
  login: () => [...authKeys.all, "login"] as const,
  logout: () => [...authKeys.all, "logout"] as const,
  removeLocalData: () => [...authKeys.all, "removeLocalData"] as const,
  password: () => [...authKeys.all, "password"] as const,
};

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
