export type Level = 0 | 1;
export type EdgeKind = "rise" | "fall";

export interface DigitalTrace {
  readonly kind: "digital";
  readonly initial: Level;
  readonly edges: readonly number[];
}

export interface AnalogTrace {
  readonly kind: "analog";
  readonly sampleRate: number;
  readonly samples: readonly number[];
}

export type Trace = DigitalTrace | AnalogTrace;

export interface Capture {
  readonly duration: number;
  readonly trigger: number | null;
  readonly traces: Readonly<Record<string, Trace>>;
}

export interface Span {
  readonly from: number;
  readonly to: number;
}

export interface DigitalMeasurement {
  readonly pulses: number;
  readonly period: number | null;
  readonly frequency: number | null;
  readonly duty: number | null;
}

export interface AnalogMeasurement {
  readonly min: number;
  readonly max: number;
  readonly peakToPeak: number;
  readonly mean: number;
  readonly rms: number;
}

const toLevel = (count: number): Level => (count % 2 === 0 ? 0 : 1);

function countEdges(edges: readonly number[], time: number, inclusive: boolean): number {
  let low = 0;
  let high = edges.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const edge = edges[middle] ?? Number.POSITIVE_INFINITY;
    if (edge < time || (inclusive && edge === time)) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

export const edgesBefore = (edges: readonly number[], time: number): number =>
  countEdges(edges, time, false);

export const edgesUpTo = (edges: readonly number[], time: number): number =>
  countEdges(edges, time, true);

export const levelAt = (trace: DigitalTrace, time: number): Level =>
  toLevel(trace.initial + edgesUpTo(trace.edges, time));

export function findEdge(trace: DigitalTrace, kind: EdgeKind, from: number): number | null {
  const wanted: Level = kind === "rise" ? 1 : 0;
  const first = edgesBefore(trace.edges, from);
  for (const [offset, time] of trace.edges.slice(first).entries()) {
    if (toLevel(trace.initial + first + offset + 1) === wanted) {
      return time;
    }
  }
  return null;
}

export function pulseAt(trace: DigitalTrace, time: number, duration: number): Span {
  const next = edgesUpTo(trace.edges, time);
  return { from: trace.edges[next - 1] ?? 0, to: trace.edges[next] ?? duration };
}

export function measureDigital(trace: DigitalTrace, span: Span): DigitalMeasurement {
  const start = edgesBefore(trace.edges, span.from);
  const rises: number[] = [];
  let level = toLevel(trace.initial + start);
  let last = span.from;
  let high = 0;
  for (const time of trace.edges.slice(start, edgesBefore(trace.edges, span.to))) {
    if (level === 1) {
      high += time - last;
    } else {
      rises.push(time);
    }
    level = toLevel(level + 1);
    last = time;
  }
  if (level === 1) {
    high += span.to - last;
  }
  const first = rises[0];
  const final = rises.at(-1);
  const period =
    first !== undefined && final !== undefined && rises.length > 1
      ? (final - first) / (rises.length - 1)
      : null;
  return {
    pulses: rises.length,
    period,
    frequency: period === null ? null : 1 / period,
    duty: span.to > span.from ? high / (span.to - span.from) : null,
  };
}

export function voltageAt(trace: AnalogTrace, time: number): number {
  const position = Math.min(Math.max(time * trace.sampleRate, 0), trace.samples.length - 1);
  const index = Math.floor(position);
  const left = trace.samples[index] ?? 0;
  const right = trace.samples[index + 1] ?? left;
  return left + (right - left) * (position - index);
}

export function measureAnalog(trace: AnalogTrace, span: Span): AnalogMeasurement | null {
  const first = Math.max(Math.ceil(span.from * trace.sampleRate), 0);
  const last = Math.min(Math.floor(span.to * trace.sampleRate), trace.samples.length - 1);
  const window = trace.samples.slice(first, last + 1);
  if (window.length === 0) {
    return null;
  }
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let sum = 0;
  let squares = 0;
  for (const sample of window) {
    min = Math.min(min, sample);
    max = Math.max(max, sample);
    sum += sample;
    squares += sample * sample;
  }
  return {
    min,
    max,
    peakToPeak: max - min,
    mean: sum / window.length,
    rms: Math.sqrt(squares / window.length),
  };
}

function joinTraces(base: Trace | undefined, chunk: Trace, offset: number): Trace {
  if (base?.kind === "digital" && chunk.kind === "digital") {
    return { ...base, edges: [...base.edges, ...chunk.edges.map((time) => time + offset)] };
  }
  if (base?.kind === "analog" && chunk.kind === "analog") {
    return { ...base, samples: [...base.samples, ...chunk.samples] };
  }
  return chunk;
}

function dropStart(trace: Trace, drop: number): Trace {
  if (trace.kind === "analog") {
    return { ...trace, samples: trace.samples.slice(Math.round(drop * trace.sampleRate)) };
  }
  const dropped = edgesBefore(trace.edges, drop);
  return {
    ...trace,
    initial: toLevel(trace.initial + dropped),
    edges: trace.edges.slice(dropped).map((time) => time - drop),
  };
}

export function appendCapture(base: Capture | null, chunk: Capture, keep: number): Capture {
  const offset = base?.duration ?? 0;
  const total = offset + chunk.duration;
  const drop = Math.max(0, total - keep);
  const traces: Record<string, Trace> = {};
  for (const [id, trace] of Object.entries(chunk.traces)) {
    traces[id] = dropStart(joinTraces(base?.traces[id], trace, offset), drop);
  }
  return { duration: total - drop, trigger: null, traces };
}

export const totalEdges = (capture: Capture): number =>
  Object.values(capture.traces).reduce(
    (sum, trace) => sum + (trace.kind === "digital" ? trace.edges.length : 0),
    0,
  );

export function withTrigger(
  capture: Capture,
  channel: string,
  edge: EdgeKind,
  from: number,
): Capture | null {
  const trace = capture.traces[channel];
  const time = trace?.kind === "digital" ? findEdge(trace, edge, from) : null;
  return time === null ? null : { ...capture, trigger: time };
}

export const activeChannels = (capture: Capture): string[] =>
  Object.entries(capture.traces)
    .filter(([, trace]) => trace.kind === "analog" || trace.edges.length > 0)
    .map(([id]) => id);
