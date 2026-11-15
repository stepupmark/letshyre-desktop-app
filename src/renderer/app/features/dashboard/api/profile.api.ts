import { invoke } from "@/lib/ipc-client";

export const getProfile = () => invoke("profile.get");

export const getProfilePhoto = () => invoke("profile.photo");
