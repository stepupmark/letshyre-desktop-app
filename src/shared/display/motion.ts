import { z } from "zod";

// Movement on screen: follow Windows' "Animation effects", or keep it reduced whatever Windows
// says (WCAG 2.3.3). Fades stay, so changes are still visible; travel and scaling go.
export const MOTION_PREFERENCES = ["system", "reduced"] as const;

export type MotionPreference = (typeof MOTION_PREFERENCES)[number];

export const motionPreferenceSchema = z.enum(MOTION_PREFERENCES);
