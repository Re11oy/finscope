import type { ExportFormat } from "../core/export";
import { exportCapture } from "../core/export";
import type { Capture, Span } from "../core/signal";
import { activeChannels, appendCapture, pulseAt } from "../core/signal";
import { clampView, zoomView } from "../core/view";
import type { Device } from "../device/device";
import type { Settings } from "./store";
import { channelNames, SETUP_KEY, useStore, visibleChannels } from "./store";

const ROLL_CHUNK = 0.05;
const NOTE_ZOOM = 20;

const { getState, setState } = useStore;

let abort: AbortController | null = null;

function show(capture: Capture): void {
  const { view, markers } = getState();
  const resized = view.to > capture.duration || getState().capture?.duration !== capture.duration;
  setState({
    capture,
    view: resized ? { from: 0, to: capture.duration } : view,
    markers: resized ? { from: capture.duration * 0.3, to: capture.duration * 0.32 } : markers,
    selection: resized ? null : getState().selection,
  });
}

async function record(signal: AbortSignal): Promise<void> {
  const { settings } = getState();
  if (settings.mode === "roll") {
    setState({ run: "roll", capture: null });
    let rolling: Capture | null = null;
    while (!signal.aborted) {
      const chunk = await getState().device.capture(
        { duration: ROLL_CHUNK, trigger: null, preTrigger: 0, analog: settings.analog },
        signal,
      );
      rolling = appendCapture(rolling, chunk, settings.duration);
      show(rolling);
    }
    return;
  }
  do {
    setState({ run: settings.mode === "repeat" ? "repeat" : "waiting" });
    show(await getState().device.capture(settings, signal));
  } while (settings.mode === "repeat" && !signal.aborted);
}

export type Outcome = "done" | "stopped" | "failed";

function failed(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const entry = { at: Date.now(), event: { kind: "error", message } as const, focus: null };
  setState({ error: message, log: [...getState().log, entry] });
}

export async function start(): Promise<Outcome> {
  stop();
  setState({ notes: [], error: null });
  const controller = new AbortController();
  abort = controller;
  try {
    await record(controller.signal);
    return controller.signal.aborted ? "stopped" : "done";
  } catch (error) {
    if (controller.signal.aborted) {
      return "stopped";
    }
    failed(error);
    return "failed";
  } finally {
    if (abort === controller) {
      abort = null;
      setState({ run: "idle" });
    }
  }
}

export function stop(): void {
  abort?.abort();
  abort = null;
  setState({ run: "idle" });
}

export function configure(patch: Partial<Settings>, byAgent = false): void {
  const keys = Object.keys(patch) as (keyof Settings)[];
  const { settings } = getState();
  if (
    keys.some(
      (key) => key !== "hidden" && JSON.stringify(patch[key]) !== JSON.stringify(settings[key]),
    )
  ) {
    stop();
  }
  const others = getState().agentSet.filter((key) => !keys.includes(key));
  setState({
    settings: { ...getState().settings, ...patch },
    agentSet: byAgent ? [...others, ...keys] : others,
  });
  const { trigger } = getState().settings;
  if (trigger && !visibleChannels(getState()).some(({ id }) => id === trigger.channel)) {
    setState({ settings: { ...getState().settings, trigger: null } });
  }
}

const captureDuration = (): number => getState().capture?.duration ?? getState().settings.duration;

export const setView = (view: Span): void => setState({ view: clampView(view, captureDuration()) });

export const fitView = (): void => setView({ from: 0, to: captureDuration() });

export function zoomBy(factor: number, anchor?: number): void {
  const { view } = getState();
  const center = anchor ?? (view.from + view.to) / 2;
  setState({ view: zoomView(view, factor, center, captureDuration()) });
}

export const setMarkers = (markers: Span): void => setState({ markers });

export function selectPulse(channel: string, time: number): void {
  const capture = getState().capture;
  const trace = capture?.traces[channel];
  if (capture && trace?.kind === "digital") {
    const pulse = pulseAt(trace, time, capture.duration);
    setState({ selection: { channel, ...pulse }, markers: pulse });
  }
}

export const rename = (channel: string, name: string): void =>
  setState({ names: { ...getState().names, [channel]: name.trim() || channel } });

export function focusNote(time: number): void {
  const span = captureDuration() / NOTE_ZOOM;
  setView({ from: time - span / 2, to: time + span / 2 });
}

export function download(format: ExportFormat): void {
  const { capture, names } = getState();
  if (!capture) {
    return;
  }
  const url = URL.createObjectURL(new Blob([exportCapture(capture, names, format)]));
  const link = document.createElement("a");
  link.href = url;
  link.download = `finscope.${format}`;
  link.click();
  URL.revokeObjectURL(url);
}

export function switchDevice(device: Device): void {
  stop();
  const { device: previous, names } = getState();
  const defaults = channelNames(previous);
  const renamed = Object.fromEntries(
    Object.entries(names).filter(([id, name]) => name !== defaults[id]),
  );
  setState({
    device,
    names: channelNames(device, renamed),
    capture: null,
    view: { from: 0, to: getState().settings.duration },
    selection: null,
    cursor: null,
    notes: [],
    agentSet: [],
  });
  if (device.kind === "demo") {
    void start();
  }
}

export function finishSetup(): void {
  localStorage.setItem(SETUP_KEY, "done");
  setState({ setup: false });
}

export function toggleHidden(channel: string): void {
  const { hidden } = getState().settings;
  configure({
    hidden: hidden.includes(channel) ? hidden.filter((id) => id !== channel) : [...hidden, channel],
  });
}

export function showOnlyActive(): void {
  const { capture } = getState();
  const active = capture ? activeChannels(capture) : [];
  configure({
    hidden:
      active.length === 0
        ? []
        : visibleChannels(getState())
            .map(({ id }) => id)
            .filter((id) => !active.includes(id)),
  });
}
