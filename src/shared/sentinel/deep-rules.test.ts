import { expect, test } from "vitest";
import {
  biosIsVm,
  findAiTools,
  findAutomation,
  findDisplayThreats,
  findRenamedApps,
  findVirtualAudio,
  findVirtualCameras,
  findWindowThreats,
  isCaptureCard,
  keepPersistent,
  OVERLAY_MIN_VISIBLE_MS,
  type ProcessInfo,
  type WindowInfo,
} from "./deep-rules";

const proc = (pid: number, name: string, path: string | null = null): ProcessInfo => ({
  pid,
  ppid: 1,
  name,
  path,
});

const OVERLAY_STYLE = 0x80000 | 0x20 | 0x8;
const own = "c:\\program files\\letshyre\\letshyre.exe";
const driverStore = "c:\\windows\\system32\\driverstore\\filerepository";

const win = (id: string, pid: number, extra: Partial<WindowInfo> = {}): WindowInfo => ({
  id,
  pid,
  title: "",
  className: "",
  exStyle: 0,
  captureExcluded: false,
  ...extra,
});

test("only real virtual machines count, never a Surface or a Hyper-V host", () => {
  expect(biosIsVm("Microsoft Corporation", "Surface Laptop 5")).toBe(false);
  expect(biosIsVm("Microsoft Corporation", "Virtual Machine")).toBe(true);
  expect(biosIsVm("VMware, Inc.", "VMware20,1")).toBe(true);
  expect(biosIsVm("QEMU", "Standard PC (Q35 + ICH9, 2009)")).toBe(true);
  expect(biosIsVm("Lenovo", "KVMart 14")).toBe(false);
});

test("overlays count only after staying up, and never from system pop-ups or this app", () => {
  const procs = [
    proc(10, "helper.exe", "c:\\users\\a\\helper.exe"),
    proc(11, "explorer.exe", "c:\\windows\\explorer.exe"),
    proc(12, "letshyre.exe", own),
    proc(13, "notes.exe", "c:\\notes\\notes.exe"),
  ];
  const windows = [
    win("a", 10, { exStyle: OVERLAY_STYLE }),
    win("b", 11, { exStyle: OVERLAY_STYLE }),
    win("c", 12, { captureExcluded: true }),
    win("d", 13, { captureExcluded: true }),
  ];
  const context = {
    procs,
    ownPaths: new Set([own]),
    systemDirs: ["c:\\windows", "c:\\program files"],
    driverStore,
  };

  const first = keepPersistent(new Map(), ["a", "b", "c", "d"], 0);
  expect(findWindowThreats(windows, { ...context, persistent: first.persistent })).toEqual([]);

  const later = keepPersistent(first.firstSeen, ["a", "b", "c", "d"], OVERLAY_MIN_VISIBLE_MS);
  expect(findWindowThreats(windows, { ...context, persistent: later.persistent })).toEqual([
    { type: "overlay", name: "helper.exe", pid: 10 },
    { type: "hiddenWindow", name: "notes.exe", pid: 13 },
  ]);
});

test("a blocked app renamed to dodge the name check is caught by its original name", () => {
  const procs = [
    proc(20, "notepad2.exe", "c:\\x\\notepad2.exe"),
    proc(21, "zoom.exe", "c:\\zoom\\zoom.exe"),
    proc(22, "letshyre.exe", own),
  ];
  const originals = new Map([
    ["c:\\x\\notepad2.exe", "Zoom.exe"],
    ["c:\\zoom\\zoom.exe", "Zoom.exe"],
    [own, "Zoom.exe"],
  ]);
  expect(findRenamedApps(procs, originals, new Set([own]))).toEqual([
    { type: "renamedApp", name: "Zoom", pid: 20 },
  ]);
});

test("AI tools are found by install folder even when renamed", () => {
  const procs = [
    proc(30, "svc.exe", "c:\\users\\a\\appdata\\local\\cluely\\svc.exe"),
    proc(31, "code.exe", "c:\\vs code\\code.exe"),
  ];
  expect(findAiTools(procs).map((threat) => threat.pid)).toEqual([30]);
});

test("a virtual camera blocks only while something feeds it", () => {
  const labels = ["OBS Virtual Camera", "ManyCam Virtual Webcam", "NVIDIA Broadcast"];
  const idle = findVirtualCameras(labels, [], false);
  expect(idle.threats).toEqual([]);
  expect(idle.notices).toEqual(["OBS Virtual Camera", "ManyCam Virtual Webcam"]);

  const live = findVirtualCameras(labels, [proc(40, "ManyCam.exe")], true);
  expect(live.threats).toEqual([
    { type: "virtualCamera", name: "OBS Virtual Camera" },
    { type: "virtualCamera", name: "ManyCam Virtual Webcam", pid: 40 },
  ]);
});

test("a plain webcam is not a capture card", () => {
  expect(isCaptureCard("USB Video Device (0c45:6366)")).toBe(false);
  expect(isCaptureCard("USB Video (534d:2109)")).toBe(true);
  expect(isCaptureCard("USB Video Capture")).toBe(true);
});

test("automation is matched on the executable, not the folder it runs from", () => {
  const procs = [
    proc(1, "code.exe", "C:\\dev\\selenium-tests\\code.exe"),
    proc(2, "chromedriver.exe", "C:\\tools\\chromedriver.exe"),
  ];
  expect(findAutomation(procs).map((threat) => threat.pid)).toEqual([2]);
});

test("a virtual display driver and a Miracast monitor each map to their own threat", () => {
  const monitor = { name: "Generic PnP Monitor", id: "MONITOR\\DEL4321", adapter: "NVIDIA RTX" };
  expect(
    findDisplayThreats([
      monitor,
      { name: "spacedesk Graphics Adapter", id: "MONITOR\\SPD0001", adapter: "spacedesk" },
      { name: "Wireless Display", id: "MONITOR\\MIRACAST\\1", adapter: "Remote Display" },
    ]).map((threat) => threat.type),
  ).toEqual(["virtualDisplay", "screenCast"]);
});

test("AI tools match whole words only", () => {
  const procs = [
    proc(50, "sensei.exe", "c:\\apps\\sensei.exe"),
    proc(51, "adobesenseihelper.exe", "c:\\program files\\adobe\\adobesenseihelper.exe"),
  ];
  expect(findAiTools(procs).map((threat) => threat.pid)).toEqual([50]);
});

test("an allowed overlay name outside the system folders is still an overlay", () => {
  const procs = [
    proc(60, "explorer.exe", "c:\\windows\\explorer.exe"),
    proc(61, "explorer.exe", "c:\\users\\a\\appdata\\explorer.exe"),
  ];
  const windows = [
    win("a", 60, { exStyle: OVERLAY_STYLE }),
    win("b", 61, { exStyle: OVERLAY_STYLE }),
  ];
  const context = {
    procs,
    ownPaths: new Set<string>(),
    systemDirs: ["c:\\windows", "c:\\program files"],
    driverStore,
    persistent: new Set(["a", "b"]),
  };
  expect(findWindowThreats(windows, context).map((threat) => threat.pid)).toEqual([61]);
});

test("an idle virtual audio device is a notice; with its routing app running it blocks", () => {
  expect(findVirtualAudio(["CABLE Input (VB-Audio Virtual Cable)"], [])).toEqual({
    threats: [],
    notices: ["CABLE Input (VB-Audio Virtual Cable)"],
  });
  expect(
    findVirtualAudio(["VoiceMeeter Input"], [proc(70, "voicemeeter.exe")]).threats,
  ).toHaveLength(1);
});
