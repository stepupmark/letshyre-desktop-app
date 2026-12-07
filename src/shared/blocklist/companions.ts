// Launchers, updaters and hosts that bring a blocked app back if left running. Ported from v1.
export const APP_COMPANIONS: Readonly<Record<string, readonly string[]>> = {
  "zoom.exe": ["zoomlauncher.exe", "cpthost.exe", "airhost.exe"],
  "teams.exe": ["ms-teamsupdate.exe", "update.exe"],
  "ms-teams.exe": ["ms-teamsupdate.exe", "msteams_autostarter.exe"],
  "msteams.exe": ["ms-teamsupdate.exe", "msteams_autostarter.exe"],
  "discord.exe": ["update.exe"],
  "slack.exe": ["update.exe"],
  "webex.exe": [
    "ciscowebexstart.exe",
    "webexhost.exe",
    "ciscocollabhost.exe",
    "atmgr.exe",
    "washost.exe",
    "wmlhost.exe",
    "ptoneclk.exe",
  ],
  "skype.exe": ["skypeapp.exe", "skypebackgroundhost.exe", "skypehost.exe", "skypebridge.exe"],
  "gotomeeting.exe": ["g2mlauncher.exe", "g2mcomm.exe", "g2mui.exe"],
  "teamviewer.exe": [
    "teamviewer_service.exe",
    "tv_w32.exe",
    "tv_x64.exe",
    "teamviewer_desktop.exe",
  ],
  "srserver.exe": ["srservice.exe"],
  "srfeature.exe": ["srservice.exe"],
  "stserver.exe": ["srservice.exe"],
  "remoting_host.exe": ["remoting_desktop.exe"],
  "snagit.exe": ["snagiteditor.exe", "snagpriv.exe"],
};

// Squirrel's Update.exe ships with many unrelated apps, so it is only touched inside the
// vendor's own install folder. A companion listed here is never matched by name alone.
export const COMPANION_SCOPES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "discord.exe": { "update.exe": "\\discord\\" },
  "slack.exe": { "update.exe": "\\slack\\" },
  "teams.exe": { "update.exe": "\\microsoft\\teams\\" },
};

const SCOPED = new Set(Object.values(COMPANION_SCOPES).flatMap((scopes) => Object.keys(scopes)));

export const companionsOf = (image: string): readonly string[] => APP_COMPANIONS[image] ?? [];

// The path fragment a companion must sit under, null when none applies, or false when
// the name is shared and this app has no scope for it.
export const companionScope = (image: string, companion: string): string | null | false => {
  const scope = COMPANION_SCOPES[image]?.[companion];
  if (scope) return scope;
  return SCOPED.has(companion) ? false : null;
};
