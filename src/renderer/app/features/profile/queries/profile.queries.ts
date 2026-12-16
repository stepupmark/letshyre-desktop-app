import { queryOptions } from "@tanstack/react-query";
import { getProfile, getProfilePhoto } from "../services/profile.service";

export const profileKeys = {
  all: ["profile"] as const,
  detail: () => [...profileKeys.all, "detail"] as const,
  photo: () => [...profileKeys.all, "photo"] as const,
  openWeb: () => [...profileKeys.all, "openWeb"] as const,
};

export const profileQuery = () =>
  queryOptions({ queryKey: profileKeys.detail(), queryFn: getProfile });

export const profilePhotoQuery = () =>
  queryOptions({ queryKey: profileKeys.photo(), queryFn: getProfilePhoto, staleTime: "static" });
