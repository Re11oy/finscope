import type { Capture, DigitalTrace, Level, Trace } from "../core/signal";
import { edgesBefore, edgesUpTo, findEdge } from "../core/signal";
import type { CaptureRequest, ChannelInfo, Device, Reading } from "./device";

const FRAME = 0.1;
const SAMPLE_RATE = 20_000;
const LIVE_WINDOW = 0.1;
const RIPPLE = 0.015;

const channels: readonly ChannelInfo[] = [
  { id: "A0", kind: "analog", name: "VOUT", port: "PA7", pin: 2 },
  { id: "D0", kind: "digital", name: "CLK", port: "PC0", pin: 16 },
  { id: "D1", kind: "digital", name: "DATA", port: "PC1", pin: 15 },
  { id: "D2", kind: "digital", name: "CS", port: "PC3", pin: 7 },
  { id: "D3", kind: "digital", name: "BTN", port: "PB2", pin: 6 },
  { id: "D4", kind: "digital", name: "D4", port: "PB3", pin: 5 },
  { id: "D7", kind: "digital", name: "D7", port: "PA7", pin: 2 },
];

const idle: Readonly<Record<string, Level>> = { D0: 0, D1: 1, D2: 1, D3: 1 };

const range = (from: number, to: number, step: number): number[] =>
  Array.from({ length: Math.ceil((to - from) / step) }, (_, index) => from + index * step);

function hash(value: number): number {
  let state = (value + 1) * 0x9e3779b1;
  state ^= state >>> 15;
  state = Math.imul(state, 0x85ebca6b);
  state ^= state >>> 13;
  return (state >>> 0) / 0xffffffff;
}

function dataEdges(frame: number): number[] {
  const bits = range(21, 69, 2).filter((_, slot) => hash(frame * 31 + slot) > 0.45);
  const edges = [...bits, 41.2, 41.207].sort((left, right) => left - right);
  return edges.length % 2 === 0 ? edges : [...edges, 69.5];
}

function frameEdges(id: string, frame: number): number[] {
  switch (id) {
    case "D0":
      return range(22, 68, 1);
    case "D1":
      return dataEdges(frame);
    case "D2":
      return [20, 70];
    case "D3":
      return [12, 12.3, 12.5, 12.9, 13.1, 85, 85.2, 85.5];
    default:
      return [];
  }
}

function volts(time: number): number {
  const phase = time % FRAME;
  const ripple = 0.03 * Math.sin(phase * 4100);
  if (phase < 0.0131) {
    return 2.2 + ripple;
  }
  if (phase < 0.0855) {
    return 0.4 + 1.8 * Math.exp(-(phase - 0.0131) / 0.007) + ripple;
  }
  return 2.2 - 1.8 * Math.exp(-(phase - 0.0855) / 0.005) + ripple;
}

function digitalTrace(id: string, from: number, to: number): DigitalTrace {
  const firstFrame = Math.floor(from / FRAME);
  const absolute = range(firstFrame, Math.ceil(to / FRAME), 1).flatMap((frame) =>
    frameEdges(id, frame).map((milliseconds) => frame * FRAME + milliseconds / 1000),
  );
  const start = edgesBefore(absolute, from);
  const level = ((idle[id] ?? 0) + start) % 2 === 0 ? 0 : 1;
  return {
    kind: "digital",
    initial: level,
    edges: absolute.slice(start, edgesUpTo(absolute, to)).map((time) => time - from),
  };
}

function trace(channel: ChannelInfo, from: number, to: number): Trace {
  if (channel.kind === "digital") {
    return digitalTrace(channel.id, from, to);
  }
  const samples = range(0, to - from, 1 / SAMPLE_RATE).map((time) => volts(from + time));
  return { kind: "analog", sampleRate: SAMPLE_RATE, samples };
}

function sleep(seconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = Number.isFinite(seconds)
      ? setTimeout(resolve, Math.max(seconds, 0) * 1000)
      : undefined;
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

const now = (): number => performance.now() / 1000;
const connected = (channel: ChannelInfo): boolean =>
  channel.kind === "analog" || channel.id in idle;
const recorded = (analog: boolean) => (channel: ChannelInfo) =>
  connected(channel) && (channel.kind === "digital" || analog);

async function capture(request: CaptureRequest, signal: AbortSignal): Promise<Capture> {
  const requested = now();
  let start = requested;
  if (request.trigger !== null) {
    const { channel, edge } = request.trigger;
    const fired = findEdge(digitalTrace(channel, requested, requested + 2 * FRAME), edge, 0);
    if (fired === null) {
      await sleep(Number.POSITIVE_INFINITY, signal);
    }
    start = requested + (fired ?? 0) - request.preTrigger * request.duration;
  }
  const end = start + request.duration;
  await sleep(end - now(), signal);
  return {
    duration: request.duration,
    trigger: request.trigger === null ? null : request.preTrigger * request.duration,
    traces: Object.fromEntries(
      channels
        .filter(recorded(request.analog))
        .map((channel) => [channel.id, trace(channel, start, end)]),
    ),
  };
}

function reading(channel: ChannelInfo, time: number): Reading | null {
  if (!connected(channel)) {
    return null;
  }
  if (channel.kind === "analog") {
    const value = volts(time);
    return { value, active: Math.abs(value - volts(time - LIVE_WINDOW)) > RIPPLE };
  }
  const recent = digitalTrace(channel.id, time - LIVE_WINDOW, time);
  return { value: (recent.initial + recent.edges.length) % 2, active: recent.edges.length > 0 };
}

export const demoDevice: Device = {
  kind: "demo",
  name: "Demo signal",
  firmware: "1.5.1",
  app: "0.1",
  maxEdges: 10_000,
  maxVolts: 2.5,
  durations: [0.01, 0.1, 1],
  channels,
  capture,
  read: () => {
    const time = now();
    return Object.fromEntries(channels.map((channel) => [channel.id, reading(channel, time)]));
  },
  counts: () => ({ captures: 0, events: 0 }),
  disconnect: () => undefined,
};
