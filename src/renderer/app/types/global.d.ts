interface Window {
  api: {
    invoke: (channel: string, input?: unknown) => Promise<unknown>;
    on: (event: string, listener: (payload: unknown) => void) => () => void;
  };
}

// Chromium-only, not yet in the DOM typings.
interface MediaRecorderOptions {
  videoKeyFrameIntervalDuration?: number;
}
