interface Window {
  api: {
    invoke: (channel: string, input?: unknown) => Promise<unknown>;
    on: (event: string, listener: (payload: unknown) => void) => () => void;
  };
}
