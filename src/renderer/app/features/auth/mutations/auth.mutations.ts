import { mutationOptions } from "@tanstack/react-query";
import { login, logout } from "../api/auth.api";

export const authKeys = { all: ["auth"] as const };

export const loginMutation = () =>
  mutationOptions({ mutationKey: [...authKeys.all, "login"], mutationFn: login });

export const logoutMutation = () =>
  mutationOptions({ mutationKey: [...authKeys.all, "logout"], mutationFn: logout });
