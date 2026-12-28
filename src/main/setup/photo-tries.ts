import { join } from "node:path";
import { app } from "electron";
import { z } from "zod";
import { PHOTO_ATTEMPTS } from "@shared/setup/setup.schema";
import { logger } from "@main/platform/logger";
import { protectedFile } from "@main/platform/protected-file";

// A held-up photo should not get endless tries.
const PHOTO_COOLDOWN_MS = 10 * 60 * 1000;

const triesSchema = z.record(
  z.string(),
  z.strictObject({ used: z.number().int().min(0), at: z.number() }),
);

type Tries = z.infer<typeof triesSchema>;

const file = () => protectedFile(join(app.getPath("userData"), "photo-tries.enc"));

const read = async (): Promise<Tries> => {
  try {
    const text = await file().read();
    return text ? triesSchema.parse(JSON.parse(text)) : {};
  } catch {
    return {};
  }
};

let stored: Promise<Tries> | null = null;

// Kept per account and on disk, so neither signing out nor a restart hands out fresh tries,
// and one candidate's pause is never another's. They start over once the pause has passed.
const usedBy = async (userId: string) => {
  const entry = (await (stored ??= read()))[userId];
  // Left by a clock that was ahead: the pause starts now instead of lasting until then.
  if (entry && entry.at > Date.now()) entry.at = Date.now();
  return entry && Date.now() - entry.at < PHOTO_COOLDOWN_MS ? entry : { used: 0, at: 0 };
};

export const photoTries = async (
  userId: string,
): Promise<{ attemptsLeft: number; retryInSeconds: number }> => {
  const { used, at } = await usedBy(userId);
  const attemptsLeft = Math.max(0, PHOTO_ATTEMPTS - used);
  return {
    attemptsLeft,
    retryInSeconds:
      attemptsLeft > 0 ? 0 : Math.max(1, Math.ceil((at + PHOTO_COOLDOWN_MS - Date.now()) / 1000)),
  };
};

export const notePhotoTry = async (userId: string, matched: boolean): Promise<void> => {
  const { used } = await usedBy(userId);
  const now = Date.now();
  const others = Object.entries(await (stored ??= read())).filter(
    ([id, entry]) => id !== userId && now - entry.at < PHOTO_COOLDOWN_MS,
  );
  const tries: Tries = Object.fromEntries(others);
  if (!matched) tries[userId] = { used: used + 1, at: now };
  stored = Promise.resolve(tries);
  await file()
    .write(JSON.stringify(tries))
    .catch((error: unknown) => logger.warn("Photo tries could not be saved", error));
};
