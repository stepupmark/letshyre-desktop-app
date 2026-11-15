import { invoke } from "@/lib/ipc-client";

export const requestMediaAccess = () => invoke("permissions.request");
