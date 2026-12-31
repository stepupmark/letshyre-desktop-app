import { join } from "node:path";
import { app, crashReporter, dialog, Menu, net, powerMonitor } from "electron";
import { createAuthApi } from "./api/auth.api";
import { createContractApi } from "./api/contract.api";
import { createRulesSource } from "./config/rules-source";
import { checkAllowedVersion } from "./update/version-gate";
import {
  createBackendClient,
  createHttp,
  createReachability,
  type FetchFn,
} from "./api/backend-client";
import { createIdentityApi } from "./api/identity.api";
import { createInterviewApi } from "./api/interview.api";
import { uploadFetch } from "./api/upload-fetch";
import { createVisionApi } from "./api/vision.api";
import { createProfileApi } from "./api/profile.api";
import { createRecordingApi } from "./api/recording.api";
import { createRoleApi } from "./api/role.api";
import { createAuthManager } from "./auth/auth-manager";
import { loadConfig } from "./config/app-config";
import { appHandlers } from "./ipc/handlers/app.handlers";
import { createAuthHandlers } from "./ipc/handlers/auth.handlers";
import { createInterviewHandlers } from "./ipc/handlers/interview.handlers";
import { displayHandlers } from "./ipc/handlers/display.handlers";
import { localeHandlers } from "./ipc/handlers/locale.handlers";
import { createProfileHandlers } from "./ipc/handlers/profile.handlers";
import { createPasswordResetHandlers } from "./ipc/handlers/password-reset.handlers";
import { createScorecardHandlers } from "./ipc/handlers/scorecard.handlers";
import { createPasswordResetApi } from "./api/password-reset.api";
import { createScorecardApi } from "./api/scorecard.api";
import { createRecordingHandlers } from "./ipc/handlers/recording.handlers";
import { createUpdateHandlers } from "./ipc/handlers/update.handlers";
import { createCheckupHandlers } from "./ipc/handlers/checkup.handlers";
import { createSetupHandlers } from "./ipc/handlers/setup.handlers";
import { registerIpcRouter } from "./ipc/ipc-router";
import { flushJournal, openJournal, record } from "./journal/event-journal";
import { getLanguage, loadLanguage } from "./platform/locale";
import { followTextSize } from "./platform/text-size";
import { flushLog, logger, setLogDirectory } from "./platform/logger";
import { GUARDED_STEPS, startGuard, stopGuard } from "./guard/flow-guard";
import { createInterviewFlow, type InterviewFlow } from "./interview/interview-flow";
import {
  hasUnsavedSubmission,
  prunePendingSubmissions,
  sendPendingSubmission,
} from "./interview/pending-submission";
import { createReviewUploads } from "./interview/review-upload";
import { createScreenRecorder } from "./recording/screen-recorder";
import { startAppUpdater } from "./update/app-updater";
import { registerAppScheme, serveApp } from "./security/app-protocol";
import { releaseKeptClosed, startSentinel, stopSentinel } from "./sentinel/sentinel-client";
import { guardAllContents, restrictPermissions } from "./security/permissions";
import { unexpectedSwitches } from "./security/launch-switches";
import { restoreGuardTarget, runRestoreGuard } from "./lockdown/restore-guard";
import { noteLockFailure } from "./lockdown/failure-watch";
import { checkNativeFiles } from "./security/native-integrity";
import { watchApiCertificate } from "./security/network-trust";
import { getSession, onSessionChange } from "./session/session-store";
import { resetEvidence } from "./setup/setup-evidence";
import { createSetupWindow } from "./windows/setup-window";
import { broadcast, registerWindow, windowsWithRole } from "./windows/window-registry";

const usesDevServer = !app.isPackaged && Boolean(process.env["ELECTRON_RENDERER_URL"]);
const isMac = process.platform === "darwin";

// A stuck disk write must not hold the app open; flushLog gives up after a second too.
const flushAll = (): Promise<unknown> =>
  Promise.race([
    Promise.all([flushJournal(), flushLog()]),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);

// Set once the flow exists, so quitting mid-interview can submit or save it first.
let flow: InterviewFlow | null = null;

// No menu, so none of Electron's default shortcuts (reload, zoom, close, full screen) reach a
// window. macOS keeps an Edit menu, without which copy and paste stop working in its fields.
const removeDefaultMenu = (): void => {
  Menu.setApplicationMenu(
    isMac
      ? Menu.buildFromTemplate([
          { role: "appMenu", submenu: [{ role: "about" }] },
          { role: "editMenu" },
        ])
      : null,
  );
};

// Chromium's network stack: system proxy and OS certificate store.
const fetch: FetchFn = (input, init) => net.fetch(input instanceof URL ? input.href : input, init);

const start = async (): Promise<void> => {
  try {
    await app.whenReady();
    setLogDirectory(app.getPath("logs"));
    const config = loadConfig();
    await Promise.all([openJournal(), loadLanguage()]);
    record({ type: "app.started", version: app.getVersion() });
    watchApiCertificate(config.apiBaseUrl);
    // GPU, network and helper processes restart on their own, but a reviewer should see it.
    app.on("child-process-gone", (_event, details) => {
      logger.warn(`${details.type} process gone`, details.reason);
      record({ type: "app.childGone", process: details.type, reason: details.reason });
    });

    const http = createHttp(config.apiBaseUrl, fetch);
    const auth = createAuthManager(createAuthApi(http));
    const backend = createBackendClient({
      baseURL: config.apiBaseUrl,
      fetch,
      getAccessToken: auth.getAccessToken,
      getSessionId: auth.getSessionId,
      getLanguage,
      refreshTokens: auth.refresh,
    });
    const mediaOrigins = new Set([new URL(config.apiBaseUrl).origin, ...config.mediaOrigins]);
    const profile = createProfileApi(backend, fetch, !app.isPackaged, mediaOrigins);
    const interviewApi = createInterviewApi(backend, uploadFetch);
    const contract = createContractApi(backend);
    const reviews = createReviewUploads(contract);
    const candidateIsActive = (userId: string) => {
      const id = auth.getSessionId();
      return () => id === auth.getSessionId() && auth.getUser()?.id === userId;
    };
    const recorder = createScreenRecorder(
      createRecordingApi(backend),
      () => auth.getUser()?.id ?? null,
      (scope) =>
        void reviews
          .sendAgain(scope, candidateIsActive(scope.userId))
          .catch((error: unknown) => logger.warn("Late recording loss was not sent", error)),
    );
    const hasUnsavedAnswers = (): boolean => {
      const userId = auth.getUser()?.id;
      return !!userId && hasUnsavedSubmission(userId);
    };
    // Closing while the recording still uploads asks first; otherwise it resumes at the next
    // sign-in, within seven days.
    const openSetup = () => {
      const window = createSetupWindow();
      registerWindow(window, "setup");
      followTextSize(window);
      let confirmed = false;
      const ask = async (unsaved: boolean) => {
        const title = unsaved
          ? "Some answers are only held while the app is open"
          : "Your recording is still uploading";
        const { response } = await dialog.showMessageBox(window, {
          type: "warning",
          buttons: ["Keep the app open", "Quit anyway"],
          defaultId: 0,
          cancelId: 0,
          title,
          message: title,
          detail: unsaved
            ? "Keep the app open to retry the submission. Quitting may lose the answers that haven’t reached the server."
            : "Keep the app open until it finishes. If you quit, it continues the next time you sign in on this computer, within 7 days.",
        });
        record({ type: "app.quitWhileUploading", quit: response === 1 });
        if (response !== 1 || window.isDestroyed()) return;
        confirmed = true;
        window.close();
      };
      window.on("close", (event) => {
        const unsaved = hasUnsavedAnswers();
        if (confirmed || (!unsaved && recorder.progress().pending === 0)) return;
        event.preventDefault();
        void ask(unsaved);
      });
    };
    const updater = startAppUpdater((state) => broadcast("update.changed", state));
    const rules = createRulesSource(contract, app.isPackaged, auth.getSessionId);
    const pruneRecoveryFiles = async () => {
      await prunePendingSubmissions();
      await reviews.prune();
    };
    await pruneRecoveryFiles().catch(() => logger.warn("Recovery file cleanup failed"));
    setInterval(() => {
      void pruneRecoveryFiles().catch(() => logger.warn("Recovery file cleanup failed"));
    }, 60 * 60_000).unref();
    let recovering = false;
    let recoveryReady = Promise.resolve();
    const recover = async () => {
      const { user, step } = getSession();
      if (!user || step !== "authenticated" || recovering) return;
      const isCurrent = candidateIsActive(user.id);
      const isActive = () => isCurrent() && getSession().step === "authenticated";
      recovering = true;
      try {
        await recoveryReady;
        if (!isActive()) return;
        await sendPendingSubmission(interviewApi, user.id, isActive, (entry) =>
          reviews.enqueue(entry, isActive),
        );
        if (isActive()) await reviews.resume(user.id, isActive);
      } catch (error) {
        logger.warn("Interview recovery failed", error);
      } finally {
        recovering = false;
      }
    };
    setInterval(() => void recover(), 30_000).unref();
    const interview = createInterviewFlow({
      api: interviewApi,
      contract,
      rules,
      reviews,
      needsSignIn: auth.needsSignIn,
      candidateIsActive,
      vision: createVisionApi(createHttp(config.aiDetectionUrl, fetch)),
      recorder,
      isReachable: createReachability(config.apiBaseUrl, fetch),
      openSetupWindow: () => openSetup(),
    });
    flow = interview;

    registerIpcRouter({
      ...appHandlers,
      ...createAuthHandlers(auth),
      ...createProfileHandlers(profile, auth),
      ...createPasswordResetHandlers(createPasswordResetApi(http)),
      ...createScorecardHandlers(
        createScorecardApi(backend, fetch, !app.isPackaged, mediaOrigins),
        auth,
      ),
      ...localeHandlers,
      ...displayHandlers,
      ...createSetupHandlers(
        createIdentityApi(backend),
        createRoleApi(backend),
        async () => {
          const user = auth.getUser();
          return user ? (await profile.get(user.name)).role : null;
        },
        rules,
      ),
      ...createInterviewHandlers(interview, auth),
      ...createRecordingHandlers(recorder, interview.speech),
      ...createUpdateHandlers(
        updater,
        () => hasUnsavedAnswers() || recorder.progress().pending > 0,
      ),
      ...createCheckupHandlers(contract, interview.governor),
    });
    restrictPermissions();
    removeDefaultMenu();
    powerMonitor.on("shutdown", (event?: Electron.Event) => finishThenQuit(event));
    onSessionChange(({ step, user }, prev) => {
      if (prev.step === "idle" && user) void checkAllowedVersion(contract);
      if (GUARDED_STEPS.includes(step)) startGuard();
      else stopGuard();
      if (step === "locked") interview.enter();
      if (step === "idle" || step === "authenticated" || step === "done") releaseKeptClosed();
      if (step === "idle" || step === "authenticated") {
        recoveryReady = Promise.all([recoveryReady, interview.leave()])
          .then(() => undefined)
          .catch((error: unknown) =>
            logger.warn("Previous interview did not finish recovery", error),
          );
        resetEvidence(step === "authenticated");
      }
      if (step === "authenticated" && user) {
        void recorder
          .resumeLeftovers(user.id)
          .catch((error: unknown) => logger.warn("Recording recovery failed", error));
        void recover();
      }
    });
    await auth.restore();

    if (!usesDevServer) await serveApp(join(__dirname, "../renderer/client"));
    await checkNativeFiles().catch((error: unknown) =>
      logger.warn("Native file check failed", error),
    );
    startSentinel();
    openSetup();
  } catch (error) {
    logger.error("startup failed", error);
    const support = import.meta.env.MAIN_VITE_SUPPORT_URL;
    dialog.showErrorBox(
      "LetsHyre could not start",
      `Something went wrong while starting the app. Restart your computer and try again.${
        support
          ? `

If it keeps happening, contact support: ${support}`
          : ""
      }`,
    );
    await flushLog();
    app.exit(1);
  }
};

// A second launch, or a letshyre:// link from the website, only brings the app forward;
// links carry no actions.
const focusApp = () => {
  const [window] = [...windowsWithRole("interview"), ...windowsWithRole("setup")];
  if (window?.isMinimized()) window.restore();
  window?.focus();
};

// Quit, shutdown or sign-out mid-interview: submit, or at least save, the interview first.
let quitting = false;
const finishThenQuit = (event?: Electron.Event): void => {
  if (!flow?.controller()) return;
  event?.preventDefault();
  if (quitting) return;
  quitting = true;
  record({ type: "app.quitDuringInterview" });
  void (flow?.shutdown() ?? Promise.resolve())
    .catch((error: unknown) => logger.warn("shutdown submit failed", error))
    .finally(() => void flushAll().finally(() => app.exit(0)));
};

// Log and keep going: Electron's own error box can hide behind the kiosk window, and a stray
// error is no reason to end someone's interview.
const onStrayError = (kind: string) => (error: unknown) => {
  logger.error(`main ${kind}`, error);
  if (kind === "uncaughtException") {
    try {
      noteLockFailure();
    } catch {
      // Logging above is all that is left to do.
    }
  }
  try {
    record({
      type: "app.error",
      kind,
      message: error instanceof Error ? error.message : String(error),
    });
  } catch {
    // The journal isn't open yet.
  }
};
process.on("uncaughtException", onStrayError("uncaughtException"));
process.on("unhandledRejection", onStrayError("unhandledRejection"));

if (app.isPackaged && unexpectedSwitches(process.argv.slice(1), process.platform).length > 0) {
  app.exit(1);
}

const guardTarget = restoreGuardTarget(process.argv);

if (guardTarget !== null) {
  void runRestoreGuard(guardTarget);
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", focusApp);
  app.on("open-url", (event) => {
    event.preventDefault();
    focusApp();
  });
  // Dumps stay on this computer; "Copy diagnostics" counts them for support.
  crashReporter.start({ uploadToServer: false });
  registerAppScheme();
  guardAllContents();
  app.on("before-quit", finishThenQuit);
  app.on("window-all-closed", () => {
    stopSentinel();
    void flushAll().finally(() => app.quit());
  });
  void start();
}
