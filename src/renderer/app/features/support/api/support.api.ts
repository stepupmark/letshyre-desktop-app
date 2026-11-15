import { invoke } from "@/lib/ipc-client";

export const getAppInfo = () => invoke("app.info");
