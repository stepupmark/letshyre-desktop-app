import type { WifiJoin } from "@shared/wifi/wifi.schema";
import { invoke } from "@/lib/ipc-client";

export const wifiStatus = () => invoke("wifi.status");

export const joinWifi = (input: WifiJoin) => invoke("wifi.join", input);

export const turnOnWifi = () => invoke("wifi.turnOn");
