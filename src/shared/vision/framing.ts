// Whether the candidate is framed well enough to start: one face, close enough, lit enough.
// A poorly placed camera would otherwise turn into no-face strikes once the clock runs.

export const FRAMING_STEADY_MS = 3000;
const FACE_MIN_AREA = 0.03;
const DARK_BELOW = 0.18;

export type Framing = "noFace" | "multipleFaces" | "tooFar" | "tooDark" | "ok";

export type FramingSample = { faces: number; faceArea: number; brightness: number };

export const framingOf = ({ faces, faceArea, brightness }: FramingSample): Framing => {
  if (brightness < DARK_BELOW) return "tooDark";
  if (faces === 0) return "noFace";
  if (faces > 1) return "multipleFaces";
  return faceArea < FACE_MIN_AREA ? "tooFar" : "ok";
};
