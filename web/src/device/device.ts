import type { AppCounts } from "../core/screen";
import type { Capture, EdgeKind } from "../core/signal";
import { levelAt } from "../core/signal";

export interface ChannelInfo {
  readonly id: string;
  readonly kind: "digital" | "analog";
  readonly name: string;
  readonly port: string;
  readonly pin: number;
}

export interface Trigger {
  readonly channel: string;
  readonly edge: EdgeKind;
}

export interface CaptureRequest {
  readonly duration: number;
  readonly trigger: Trigger | null;
  readonly preTrigger: number;
  readonly analog: boolean;
}

export interface Reading {
  readonly value: number;
  readonly active: boolean;
}

export interface Device {
  readonly kind: "demo" | "flipper";
  readonly name: string;
  readonly firmware: string;
  readonly app: string;
  readonly maxEdges: number;
  readonly maxVolts: number;
  readonly durations: readonly number[];
  readonly channels: readonly ChannelInfo[];
  capture(request: CaptureRequest, signal: AbortSignal): Promise<Capture>;
  read(): Readonly<Record<string, Reading | null>>;
  counts(): AppCounts;
  disconnect(): void;
}

export function lastReadings(capture: Capture): Record<string, Reading> {
  return Object.fromEntries(
    Object.entries(capture.traces).map(([id, trace]) => [
      id,
      trace.kind === "digital"
        ? { value: levelAt(trace, capture.duration), active: trace.edges.length > 0 }
        : { value: trace.samples.at(-1) ?? 0, active: false },
    ]),
  );
}

export const hasAnalog = (device: Device): boolean =>
  device.channels.some((channel) => channel.kind === "analog");

export function shownChannels(device: Device, analog: boolean): readonly ChannelInfo[] {
  const taken = new Set(
    device.channels.filter((channel) => channel.kind === "analog").map(({ port }) => port),
  );
  return device.channels.filter((channel) =>
    channel.kind === "analog" ? analog : !(analog && taken.has(channel.port)),
  );
}
