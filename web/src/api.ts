import type { ExportFormat } from "./core/export";
import { exportCapture } from "./core/export";
import type { AnalogMeasurement, Capture, DigitalMeasurement, Span, Trace } from "./core/signal";
import {
  edgesBefore,
  edgesUpTo,
  levelAt,
  measureAnalog,
  measureDigital,
  totalEdges,
} from "./core/signal";
import type { Trigger } from "./device/device";
import { hasAnalog } from "./device/device";
import type { Mode } from "./i18n";
import * as actions from "./state/actions";
import type { LogEvent, Note, Settings } from "./state/store";
import { useStore, visibleChannels } from "./state/store";

const { getState, setState } = useStore;

const device = () => getState().device;

const MODES: readonly Mode[] = ["single", "repeat", "roll"];
const FORMATS: readonly ExportFormat[] = ["vcd", "csv", "json"];

function fail(message: string): never {
  throw new Error(`finscope: ${message}`);
}

function log(event: LogEvent, focus: Span | null = null): void {
  const entry = { at: Date.now(), event, focus };
  setState({ agentOpen: true, log: [...getState().log, entry] });
}

const origin = (): number => getState().capture?.trigger ?? 0;

function loaded(): Capture {
  return getState().capture ?? fail("nothing captured yet, call capture() first");
}

function spanOf(input: Partial<Span> | undefined, capture: Capture): Span {
  const span = { from: input?.from ?? 0, to: input?.to ?? capture.duration };
  if (!(span.from >= 0 && span.to <= capture.duration && span.from < span.to)) {
    fail(`span must satisfy 0 <= from < to <= ${capture.duration}`);
  }
  return span;
}

function checkTrigger(trigger: Trigger): void {
  const channel = visibleChannels(getState()).find((candidate) => candidate.id === trigger.channel);
  if (channel?.kind !== "digital" || device().read()[channel.id] === null) {
    fail(`trigger.channel must be a shown, connected digital channel, got ${trigger.channel}`);
  }
  if (trigger.edge !== "rise" && trigger.edge !== "fall") {
    fail("trigger.edge must be rise or fall");
  }
}

function checkHidden(hidden: unknown): void {
  const ids = device().channels.map(({ id }) => id);
  if (hidden !== undefined && !(Array.isArray(hidden) && hidden.every((id) => ids.includes(id)))) {
    fail(`hidden must be a list of channel ids: ${ids.join(", ")}`);
  }
}

function checkSettings(patch: Partial<Settings>): void {
  if (patch.mode !== undefined && !MODES.includes(patch.mode)) {
    fail(`mode must be one of ${MODES.join(", ")}`);
  }
  if (patch.duration !== undefined && !device().durations.includes(patch.duration)) {
    fail(`duration must be one of ${device().durations.join(", ")} seconds`);
  }
  if (patch.preTrigger !== undefined && !(patch.preTrigger >= 0 && patch.preTrigger <= 0.5)) {
    fail("preTrigger must be between 0 and 0.5");
  }
  if (patch.analog !== undefined && typeof patch.analog !== "boolean") {
    fail("analog must be true or false");
  }
  if (patch.analog && !hasAnalog(device())) {
    fail("this device has no analog input, update the Flipper app");
  }
  if (patch.trigger) {
    checkTrigger(patch.trigger);
  }
  checkHidden(patch.hidden);
}

function readTrace(trace: Trace, span: Span) {
  if (trace.kind === "analog") {
    const first = Math.ceil(span.from * trace.sampleRate);
    return {
      kind: trace.kind,
      sampleRate: trace.sampleRate,
      from: first / trace.sampleRate,
      samples: trace.samples.slice(first, Math.floor(span.to * trace.sampleRate) + 1),
    };
  }
  return {
    kind: trace.kind,
    initial: levelAt(trace, span.from),
    edges: trace.edges.slice(edgesUpTo(trace.edges, span.from), edgesBefore(trace.edges, span.to)),
  };
}

function measureTrace(trace: Trace, span: Span): DigitalMeasurement | AnalogMeasurement | null {
  return trace.kind === "analog" ? measureAnalog(trace, span) : measureDigital(trace, span);
}

function state() {
  const { settings, names, run, capture, view, markers, selection, notes } = getState();
  const { kind, name, firmware, app, maxEdges, maxVolts, durations, read } = device();
  const live = read();
  return {
    device: { kind, name, firmware, app, link: getState().link },
    limits: { maxEdges, maxVolts, durations, analog: hasAnalog(device()) },
    channels: visibleChannels(getState()).map((channel) => ({
      ...channel,
      name: names[channel.id] ?? channel.id,
      hidden: settings.hidden.includes(channel.id),
      connected: live[channel.id] !== null,
      value: live[channel.id]?.value ?? null,
    })),
    settings,
    run,
    capture: capture && {
      duration: capture.duration,
      trigger: capture.trigger,
      edges: totalEdges(capture),
    },
    view,
    markers,
    selection,
    notes,
  };
}

function perChannel<Result>(
  span: Partial<Span> | undefined,
  pick: (trace: Trace, span: Span) => Result,
): Record<string, Result> {
  const capture = loaded();
  const window = spanOf(span, capture);
  return Object.fromEntries(
    Object.entries(capture.traces).map(([id, trace]) => [id, pick(trace, window)]),
  );
}

const api = {
  state,

  configure(patch: Partial<Settings>) {
    checkSettings(patch);
    const before = getState().settings;
    const changed = Object.fromEntries(
      Object.entries(patch).filter(
        ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof Settings]),
      ),
    );
    actions.configure(changed, true);
    log({ kind: "configure", patch: changed });
    return getState().settings;
  },

  async capture() {
    const { settings } = getState();
    if (settings.mode !== "single") {
      fail("capture() records once: configure({ mode: 'single' }) first");
    }
    await actions.start();
    const capture = loaded();
    log({ kind: "capture", edges: totalEdges(capture) }, { from: 0, to: capture.duration });
    return state().capture;
  },

  stop() {
    actions.stop();
    log({ kind: "stop" });
  },

  measure(span?: Partial<Span>) {
    const result = perChannel(span, measureTrace);
    log({ kind: "measure", channels: Object.keys(result) }, spanOf(span, loaded()));
    return result;
  },

  read(span?: Partial<Span>) {
    const result = perChannel(span, readTrace);
    log({ kind: "read", channels: Object.keys(result) }, spanOf(span, loaded()));
    return result;
  },

  rename(channel: string, name: string) {
    if (!device().channels.some((candidate) => candidate.id === channel)) {
      fail(`unknown channel ${channel}`);
    }
    actions.rename(channel, String(name));
    log({ kind: "rename", channel, name: String(name) });
  },

  setView(view: Span) {
    actions.setView(spanOf(view, loaded()));
    log({ kind: "view", span: getState().view, origin: origin() }, getState().view);
  },

  setMarkers(markers: Span) {
    actions.setMarkers(spanOf(markers, loaded()));
    log({ kind: "markers", span: markers, origin: origin() }, markers);
  },

  addNote(note: Pick<Note, "time" | "title" | "text">) {
    const { time } = note;
    if (!(time >= 0 && time <= loaded().duration)) {
      fail(`note.time must be between 0 and ${loaded().duration}`);
    }
    const { notes } = getState();
    const id = (notes.at(-1)?.id ?? 0) + 1;
    setState({
      notes: [
        ...notes,
        { id, time, title: String(note.title ?? ""), text: String(note.text ?? "") },
      ],
    });
    actions.focusNote(time);
    log({ kind: "note", id }, getState().view);
    return id;
  },

  removeNote(id: number) {
    setState({ notes: getState().notes.filter((note) => note.id !== id) });
    log({ kind: "removeNote", id });
  },

  export(format: ExportFormat) {
    if (!FORMATS.includes(format)) {
      fail(`format must be one of ${FORMATS.join(", ")}`);
    }
    log({ kind: "export", format });
    return exportCapture(loaded(), getState().names, format);
  },
};

export type FinscopeApi = typeof api;

declare global {
  interface Window {
    finscope: FinscopeApi;
  }
}

export function installApi(): void {
  window.finscope = new Proxy(api, {
    get(target, key) {
      setState({ agentSeen: Date.now() });
      return Reflect.get(target, key);
    },
  });
}
