interface Window {
  api: {
    invoke: (channel: string, input?: unknown) => Promise<unknown>;
  };
}
