import type { InterviewRules } from "@shared/setup/setup.schema";

// The interview site's defaults (letshyre-interview src/config/interviewRules.js). They move
// to the backend's thresholds endpoint once it exists, so the numbers shown are the ones enforced.
export const DEFAULT_INTERVIEW_RULES: InterviewRules = {
  strikes: 3,
  faceInARow: 2,
  faceTotal: 3,
  disconnects: 3,
  heldSeconds: 30,
};

// The site's default interview length (VITE_AI_INTERVIEW_DURATION_MINUTES). Unpackaged
// builds may stretch it for soak runs.
const soakMinutes = Number(process.env["PROCTOR_INTERVIEW_MINUTES"]);
export const interviewDurationMs = (isPackaged: boolean): number =>
  !isPackaged && soakMinutes > 0 ? soakMinutes * 60_000 : 15 * 60_000;
