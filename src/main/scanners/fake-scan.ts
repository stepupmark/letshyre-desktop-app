// Developers usually have a browser or chat app open, so a development build can fake the
// scan. A packaged build never does, whatever the environment says.
export type FakeScan = "clean" | "dirty";

export const fakeScanMode = (isPackaged: boolean, value: string | undefined): FakeScan | null =>
  !isPackaged && (value === "clean" || value === "dirty") ? value : null;

// Image names a development build leaves out of the real scan, so the tools used to build this
// app can stay open. A packaged build never skips anything.
export const devAllowList = (isPackaged: boolean, value: string | undefined): string[] =>
  isPackaged
    ? []
    : [
        ...new Set(
          (value ?? "")
            .split(",")
            .map((name) => name.trim().toLowerCase())
            .filter((name) => /^[\w .-]+\.(exe|app)$/.test(name)),
        ),
      ];
