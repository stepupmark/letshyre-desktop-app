// The chord main registers in lockdown-guard.ts, named as the keyboard labels it.
export const emergencyKeys = (): string =>
  navigator.userAgent.includes("Mac") ? "Control + Option + Shift + E" : "Ctrl + Alt + Shift + E";
