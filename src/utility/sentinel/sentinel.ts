// Phase 3 loads the native scanner here. For now the process only proves it starts.
process.parentPort.postMessage({ type: "ready" });
process.parentPort.on("message", () => undefined);
