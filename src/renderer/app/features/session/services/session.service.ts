import { invoke } from "@/lib/ipc-client";

export const getSession = () => invoke("session.get");
