import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { nativeImage, type NativeImage } from "electron";

const STORE_APP = /^[a-z]:\\Program Files\\WindowsApps\\[^\\]+/i;
const SIZES = [
  ".targetsize-48_altform-unplated.",
  ".targetsize-48.",
  ".scale-200.",
  ".scale-100.",
  ".",
];

// Store apps such as Teams keep their logo beside the program, which has only Windows' blank icon.
export const storeLogo = async (program: string): Promise<NativeImage | null> => {
  const root = STORE_APP.exec(program)?.[0];
  if (!root) return null;
  try {
    const manifest = await readFile(join(root, "AppxManifest.xml"), "utf8");
    const logo = /Square44x44Logo="([^"]+)"/.exec(manifest)?.[1];
    if (!logo) return null;
    const path = resolve(root, logo);
    if (!path.startsWith(root + sep)) return null;
    const files = await readdir(dirname(path));
    const name = basename(path, extname(path));
    for (const size of SIZES) {
      const file = `${name}${size}png`;
      if (!files.includes(file)) continue;
      const image = nativeImage.createFromPath(join(dirname(path), file));
      if (!image.isEmpty()) return image;
    }
  } catch {
    return null;
  }
  return null;
};
