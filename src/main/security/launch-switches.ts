// The NSIS updater relaunches the app with --updated, and a locked interview starts a copy with
// --restore-guard; a letshyre:// link arrives as a plain argument.
const ALLOWED = new Set(["--updated", "--restore-guard"]);

// Chromium reads switches written with "-" too, and on Windows with "/".
const isSwitch = (arg: string, platform: NodeJS.Platform): boolean =>
  arg.startsWith("-") || (platform === "win32" && arg.startsWith("/"));

// Switches a packaged build refuses to start with, such as --proxy-server or
// --remote-debugging-port, which would let traffic or the pages be watched and changed.
export const unexpectedSwitches = (args: readonly string[], platform: NodeJS.Platform): string[] =>
  args.filter((arg) => isSwitch(arg, platform) && !ALLOWED.has(arg.split("=")[0] ?? arg));
