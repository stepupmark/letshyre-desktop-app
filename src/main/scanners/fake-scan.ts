// Developers usually have a browser or chat app open, so a development build can fake the
// scan. A packaged build never does, whatever the environment says.
export type FakeScan = "clean" | "dirty";

export const fakeScanMode = (isPackaged: boolean, value: string | undefined): FakeScan | null =>
  !isPackaged && (value === "clean" || value === "dirty") ? value : null;
