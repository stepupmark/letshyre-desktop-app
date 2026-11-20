import { invoke } from "@/lib/ipc-client";

export const sendResetCode = (email: string) => invoke("password.sendCode", { email });

export const verifyResetCode = (code: string) => invoke("password.verifyCode", { code });

export const saveNewPassword = (password: string) => invoke("password.reset", { password });
