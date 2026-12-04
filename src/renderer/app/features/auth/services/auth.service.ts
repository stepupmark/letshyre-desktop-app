import type { LoginInput } from "@shared/auth/auth.schema";
import { invoke } from "@/lib/ipc-client";

export const login = (input: LoginInput) => invoke("auth.login", input);

export const logout = () => invoke("auth.logout");
