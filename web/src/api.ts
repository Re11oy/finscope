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
import { clipSpan } from "./core/view";
import type { Trigger } from "./device/device";
import { hasAnalog } from "./device/device";
import type { Mode } from "./i18n";
import * as actions from "./state/actions";
import type { LogEvent, Note, Settings } from "./state/store";
import { useStore, visibleChannels } from "./state/store";

const { getState, setState } = useStore;

const device = () => getState().device;

const MODES: readonly Mode[] = ["single", "repeat", "roll"];
const SETTINGS: readonly (keyof Settings)[] = [
  "mode",
  "duration",
  "trigger",
  "preTrigger",
  "analog",
  "hidden",
];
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
  return (
    clipSpan(span, capture.duration) ??
    fail(`span must overlap 0 ... ${capture.duration} with from < to`)
  );
}

let lastNote = 0;

function noteIndex(id: number): number {
  const index = getState().notes.findIndex((note) => note.id === id);
  return index < 0 ? fail(`unknown note ${id}`) : index;
}

function checkSetUp(): void {
  const missing = SETTINGS.filter((key) => !getState().agentSet.includes(key));
  if (missing.length > 0) {
    fail(`set up this experiment first: configure() every setting, missing ${missing.join(", ")}`);
  }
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
  const { settings, names, run, capture, error, view, markers, selection, notes, language } =
    getState();
  const { kind, name, firmware, app, maxEdges, maxVolts, durations, read } = device();
  const live = read();
  return {
    device: { kind, name, firmware, app, link: getState().link },
    language,
    limits: { maxEdges, maxVolts, durations, analog: hasAnalog(device()) },
    channels: visibleChannels(getState()).map((channel) => ({
      ...channel,
      name: names[channel.id] ?? channel.id,
      hidden: settings.hidden.includes(channel.id),
      connected: kind === "flipper" ? null : live[channel.id] !== null,
      value: live[channel.id]?.value ?? null,
    })),
    settings,
    run,
    error,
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
    actions.configure(patch, true);
    log({ kind: "configure", patch: changed });
    return getState().settings;
  },

  async capture() {
    const { settings } = getState();
    if (settings.mode !== "single") {
      fail(`capture() records once in single mode, use start() for ${settings.mode}`);
    }
    checkSetUp();
    const outcome = await actions.start();
    if (outcome !== "done") {
      fail(outcome === "stopped" ? "stopped" : (getState().error ?? "recording failed"));
    }
    const capture = loaded();
    log({ kind: "capture", edges: totalEdges(capture) }, { from: 0, to: capture.duration });
    return state().capture;
  },

  start() {
    checkSetUp();
    const { mode } = getState().settings;
    void actions.start();
    log({ kind: "start", mode });
  },

  stop() {
    actions.stop();
    log({ kind: "stop" });
  },

  async levels() {
    const { run, settings } = getState();
    if (run !== "idle") {
      fail("a recording is running, call stop() first");
    }
    const request = {
      duration: Math.min(...device().durations),
      trigger: null,
      preTrigger: 0,
      analog: settings.analog,
    };
    await device().capture(request, new AbortController().signal);
    const values = Object.fromEntries(
      visibleChannels(getState()).map(({ id }) => [id, device().read()[id]?.value ?? null]),
    );
    log({ kind: "levels", values });
    return values;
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
    const span = getState().markers;
    log({ kind: "markers", span, origin: origin() }, span);
  },

  addNote(note: Pick<Note, "time" | "title" | "text">) {
    const { time } = note;
    if (!(time >= 0 && time <= loaded().duration)) {
      fail(`note.time must be between 0 and ${loaded().duration}`);
    }
    const { notes } = getState();
    lastNote += 1;
    const id = lastNote;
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

  updateNote(id: number, patch: Partial<Pick<Note, "time" | "title" | "text">>) {
    const index = noteIndex(id);
    const { time } = patch;
    if (time !== undefined && !(time >= 0 && time <= loaded().duration)) {
      fail(`note.time must be between 0 and ${loaded().duration}`);
    }
    const notes = [...getState().notes];
    const note = notes[index] as Note;
    notes[index] = {
      id,
      time: time ?? note.time,
      title: patch.title === undefined ? note.title : String(patch.title),
      text: patch.text === undefined ? note.text : String(patch.text),
    };
    setState({ notes });
    log({ kind: "updateNote", id });
    return notes[index];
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
