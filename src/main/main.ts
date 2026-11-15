import { join } from "node:path";
import { app, BrowserWindow, net } from "electron";
import { createAuthApi } from "./api/auth.api";
import { createBackendClient, createHttp, type FetchFn } from "./api/backend-client";
import { createIdentityApi } from "./api/identity.api";
import { createInterviewApi } from "./api/interview.api";
import { createVisionApi } from "./api/vision.api";
import { createProfileApi } from "./api/profile.api";
import { createRecordingApi } from "./api/recording.api";
import { createRoleApi } from "./api/role.api";
import { createAuthManager } from "./auth/auth-manager";
import { loadConfig } from "./config/app-config";
import { appHandlers } from "./ipc/handlers/app.handlers";
import { createAuthHandlers } from "./ipc/handlers/auth.handlers";
import { createInterviewHandlers } from "./ipc/handlers/interview.handlers";
import { localeHandlers } from "./ipc/handlers/locale.handlers";
import { createProfileHandlers } from "./ipc/handlers/profile.handlers";
import { createRecordingHandlers } from "./ipc/handlers/recording.handlers";
import { createSetupHandlers } from "./ipc/handlers/setup.handlers";
import { registerIpcRouter } from "./ipc/ipc-router";
import { flushJournal, openJournal, record } from "./journal/event-journal";
import { getLanguage, loadLanguage } from "./platform/locale";
import { logger, setLogDirectory } from "./platform/logger";
import { GUARDED_STEPS, startGuard, stopGuard } from "./guard/flow-guard";
import { createInterviewFlow } from "./interview/interview-flow";
import { createScreenRecorder } from "./recording/screen-recorder";
import { registerAppScheme, serveApp } from "./security/app-protocol";
import { startSentinel, stopSentinel } from "./sentinel/sentinel-client";
import { restrictPermissions } from "./security/permissions";
import { onSessionChange } from "./session/session-store";
import { resetEvidence } from "./setup/setup-evidence";
import { createSetupWindow } from "./windows/setup-window";
import { registerWindow } from "./windows/window-registry";

const usesDevServer = !app.isPackaged && Boolean(process.env["ELECTRON_RENDERER_URL"]);

// Chromium's network stack: system proxy and OS certificate store.
const fetch: FetchFn = (input, init) => net.fetch(input instanceof URL ? input.href : input, init);

const start = async (): Promise<void> => {
  try {
    await app.whenReady();
    setLogDirectory(app.getPath("logs"));
    const config = loadConfig();
    await Promise.all([openJournal(), loadLanguage()]);
    record({ type: "app.started", version: app.getVersion() });

    const auth = createAuthManager(createAuthApi(createHttp(config.apiBaseUrl, fetch)));
    const backend = createBackendClient({
      baseURL: config.apiBaseUrl,
      fetch,
      getAccessToken: auth.getAccessToken,
      getLanguage,
      refreshTokens: auth.refresh,
    });
    const profile = createProfileApi(backend, fetch, !app.isPackaged);
    const recorder = createScreenRecorder(createRecordingApi(backend));
    const interview = createInterviewFlow({
      api: createInterviewApi(backend),
      vision: createVisionApi(createHttp(config.aiDetectionUrl, fetch)),
      recorder,
      openSetupWindow: () => registerWindow(createSetupWindow(), "setup"),
    });

    registerIpcRouter({
      ...appHandlers,
      ...createAuthHandlers(auth),
      ...createProfileHandlers(profile, auth),
      ...localeHandlers,
      ...createSetupHandlers(createIdentityApi(backend), createRoleApi(backend)),
      ...createInterviewHandlers(interview),
      ...createRecordingHandlers(recorder),
    });
    restrictPermissions();
    onSessionChange(({ step }) => {
      if (GUARDED_STEPS.includes(step)) startGuard();
      else stopGuard();
      if (step === "locked") interview.enter();
      if (step === "authenticated") void recorder.resumeLeftovers();
      if (step === "idle" || step === "authenticated") {
        interview.leave();
        resetEvidence(step === "authenticated");
      }
    });
    await auth.restore();

    if (!usesDevServer) await serveApp(join(__dirname, "../renderer/client"));
    startSentinel();
    registerWindow(createSetupWindow(), "setup");
  } catch (error) {
    logger.error("startup failed", error);
    app.exit(1);
  }
};

registerAppScheme();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on("window-all-closed", () => {
    stopSentinel();
    void flushJournal().finally(() => app.quit());
  });
  void start();
}
