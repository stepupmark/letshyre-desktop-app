import { z } from "zod";

// Larger text for candidates who need it (WCAG 1.4.4). Main applies it as a zoom factor, so
// the locked interview window follows it too.
export const TEXT_SIZES = ["default", "large", "larger", "double"] as const;

export type TextSize = (typeof TEXT_SIZES)[number];

export const textSizeSchema = z.enum(TEXT_SIZES);

export const ZOOM_FOR: Record<TextSize, number> = {
  default: 1,
  large: 1.15,
  larger: 1.3,
  double: 2,
};
