import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { motionPreferenceSchema } from "@shared/display/motion";
import { textSizeSchema } from "@shared/display/text-size";
import { LANGUAGE_CODES } from "@shared/i18n/languages";
import { writeFileAtomic } from "./atomic-write";

// What the candidate chose on this computer. Each field is optional so one bad value never
// throws away the others.
const settingsSchema = z.object({
  language: z.enum(LANGUAGE_CODES).optional().catch(undefined),
  textSize: textSizeSchema.optional().catch(undefined),
  motion: motionPreferenceSchema.optional().catch(undefined),
});

export type Settings = z.infer<typeof settingsSchema>;

let settings: Settings = {};

const settingsPath = () => join(app.getPath("userData"), "settings.json");

export const loadSettings = async (): Promise<Settings> => {
  try {
    const parsed = settingsSchema.safeParse(JSON.parse(await readFile(settingsPath(), "utf8")));
    settings = parsed.success ? parsed.data : {};
  } catch {
    settings = {};
  }
  return settings;
};

export const getSettings = (): Settings => settings;

export const saveSettings = async (patch: Settings): Promise<void> => {
  settings = { ...settings, ...patch };
  await writeFileAtomic(settingsPath(), JSON.stringify(settings));
};
