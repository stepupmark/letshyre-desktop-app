// Whether the photo would show one whole face: alone, in the middle, close enough and lit enough.

const FACE_MIN_AREA = 0.03;
const DARK_BELOW = 0.18;
// How far the middle of the face may sit from the middle of the picture, as a share of it.
const OFF_CENTRE_X = 0.18;
const OFF_CENTRE_Y = 0.17;

export type Framing = "noFace" | "multipleFaces" | "tooFar" | "offCentre" | "tooDark" | "ok";

export type FramingSample = {
  faces: number;
  faceArea: number;
  // The middle of the largest face, 0 to 1 across and down the picture.
  faceCentre: { x: number; y: number } | null;
  brightness: number;
};

export const framingOf = ({ faces, faceArea, faceCentre, brightness }: FramingSample): Framing => {
  if (brightness < DARK_BELOW) return "tooDark";
  if (faces === 0 || !faceCentre) return "noFace";
  if (faces > 1) return "multipleFaces";
  if (faceArea < FACE_MIN_AREA) return "tooFar";
  const centred =
    Math.abs(faceCentre.x - 0.5) <= OFF_CENTRE_X && Math.abs(faceCentre.y - 0.5) <= OFF_CENTRE_Y;
  return centred ? "ok" : "offCentre";
};
