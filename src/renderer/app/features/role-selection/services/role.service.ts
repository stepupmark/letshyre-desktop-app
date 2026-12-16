import type { RoleChoice } from "@shared/setup/setup.schema";
import { invoke } from "@/lib/ipc-client";

export const lookupRole = (role: string) => invoke("role.lookup", role);

export const chooseRole = (choice: RoleChoice) => invoke("role.choose", choice);

export const currentRole = () => invoke("role.current");

export const assignedSkills = () => invoke("role.assignedSkills");
