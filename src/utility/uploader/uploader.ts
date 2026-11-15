// Phase 5 adds the encrypted spill store and chunk upload.
process.parentPort.postMessage({ type: "ready" });
process.parentPort.on("message", () => undefined);
