import { useMemo } from "react";
import { create } from "zustand";
import type { ExportFormat } from "../core/export";
import type { Capture, Span } from "../core/signal";
import { demoDevice } from "../device/demo";
import type { ChannelInfo, Device, Trigger } from "../device/device";
import { shownChannels } from "../device/device";
import type { Language, Messages, Mode } from "../i18n";
import { messages } from "../i18n";

export interface Settings {
  readonly mode: Mode;
  readonly duration: number;
  readonly trigger: Trigger | null;
  readonly preTrigger: number;
  readonly analog: boolean;
  readonly hidden: readonly string[];
}

export interface Selection extends Span {
  readonly channel: string;
}

export interface Note {
  readonly id: number;
  readonly time: number;
  readonly title: string;
  readonly text: string;
}

export type LogEvent =
  | { readonly kind: "configure"; readonly patch: Partial<Settings> }
  | { readonly kind: "capture"; readonly edges: number }
  | { readonly kind: "start"; readonly mode: Mode }
  | { readonly kind: "stop" }
  | { readonly kind: "measure" | "read"; readonly channels: readonly string[] }
  | { readonly kind: "rename"; readonly channel: string; readonly name: string }
  | { readonly kind: "view" | "markers"; readonly span: Span; readonly origin: number }
  | { readonly kind: "note" | "updateNote" | "removeNote"; readonly id: number }
  | { readonly kind: "levels"; readonly values: Readonly<Record<string, number | null>> }
  | { readonly kind: "export"; readonly format: ExportFormat }
  | { readonly kind: "error"; readonly message: string };

export interface LogEntry {
  readonly at: number;
  readonly event: LogEvent;
  readonly focus: Span | null;
}

export type Run = "idle" | "waiting" | "repeat" | "roll";

export type Link =
  | "unsupported"
  | "idle"
  | "connecting"
  | "busy"
  | "noApp"
  | "outdated"
  | "connected";

export const SETUP_KEY = "finscope.setup";

export interface State {
  readonly device: Device;
  readonly link: Link;
  readonly setup: boolean;
  readonly language: Language;
  readonly agentOpen: boolean;
  readonly settings: Settings;
  readonly names: Readonly<Record<string, string>>;
  readonly run: Run;
  readonly capture: Capture | null;
  readonly error: string | null;
  readonly view: Span;
  readonly markers: Span;
  readonly selection: Selection | null;
  readonly cursor: number | null;
  readonly notes: readonly Note[];
  readonly log: readonly LogEntry[];
  readonly agentSeen: number | null;
  readonly agentSet: readonly (keyof Settings)[];
}

const duration = 0.1;

export const channelNames = (
  device: Device,
  names: Readonly<Record<string, string>> = {},
): Record<string, string> =>
  Object.fromEntries(
    device.channels.map((channel) => [channel.id, names[channel.id] ?? channel.name]),
  );

export const useStore = create<State>(() => ({
  device: demoDevice,
  link: "serial" in navigator ? "idle" : "unsupported",
  setup: localStorage.getItem(SETUP_KEY) === null,
  language: window.location.hash === "#ru" ? "ru" : "en",
  agentOpen: false,
  settings: {
    mode: "single",
    duration,
    trigger: { channel: "D2", edge: "fall" },
    preTrigger: 0.2,
    analog: true,
    hidden: [],
  },
  names: channelNames(demoDevice),
  run: "idle",
  capture: null,
  error: null,
  view: { from: 0, to: duration },
  markers: { from: duration * 0.3, to: duration * 0.32 },
  selection: null,
  cursor: null,
  notes: [],
  log: [],
  agentSeen: null,
  agentSet: [],
}));

export const useDevice = (): Device => useStore((state) => state.device);

export const useMessages = (): Messages => messages[useStore((state) => state.language)];

export const visibleChannels = (state: State): readonly ChannelInfo[] =>
  shownChannels(state.device, state.settings.analog);

export function useChannels(): readonly ChannelInfo[] {
  const device = useDevice();
  const analog = useStore((state) => state.settings.analog);
  return useMemo(() => shownChannels(device, analog), [device, analog]);
}

export function useTracks(): readonly ChannelInfo[] {
  const channels = useChannels();
  const hidden = useStore((state) => state.settings.hidden);
  return useMemo(
    () => channels.filter((channel) => !hidden.includes(channel.id)),
    [channels, hidden],
  );
}
