import type { Capture, Trace } from "./signal";
import { levelAt, voltageAt } from "./signal";

export type ExportFormat = "vcd" | "csv" | "json";

type Names = Readonly<Record<string, string>>;

interface Change {
  readonly time: number;
  readonly text: string;
}

const NANOSECONDS = 1e9;
const vcdCode = (index: number): string => String.fromCharCode(33 + index);

function vcdChanges(trace: Trace, code: string): Change[] {
  if (trace.kind === "analog") {
    return trace.samples.map((sample, index) => ({
      time: index / trace.sampleRate,
      text: `r${sample.toFixed(4)} ${code}`,
    }));
  }
  return [0, ...trace.edges].map((time, index) => ({
    time,
    text: `${(trace.initial + index) % 2}${code}`,
  }));
}

export function toVcd(capture: Capture, names: Names): string {
  const entries = Object.entries(capture.traces);
  const header = [
    "$timescale 1 ns $end",
    "$scope module finscope $end",
    ...entries.map(([id, trace], index) =>
      trace.kind === "analog"
        ? `$var real 64 ${vcdCode(index)} ${names[id] ?? id} $end`
        : `$var wire 1 ${vcdCode(index)} ${names[id] ?? id} $end`,
    ),
    "$upscope $end",
    "$enddefinitions $end",
  ];
  const changes = entries
    .flatMap(([, trace], index) => vcdChanges(trace, vcdCode(index)))
    .map((change) => ({ ...change, time: Math.round(change.time * NANOSECONDS) }))
    .sort((left, right) => left.time - right.time);
  const body: string[] = [];
  let current = -1;
  for (const change of changes) {
    if (change.time !== current) {
      current = change.time;
      body.push(`#${current}`);
    }
    body.push(change.text);
  }
  return [...header, ...body, `#${Math.round(capture.duration * NANOSECONDS)}`, ""].join("\n");
}

function csvTimes(capture: Capture): number[] {
  const times = new Set<number>([0, capture.duration]);
  for (const trace of Object.values(capture.traces)) {
    if (trace.kind === "digital") {
      for (const time of trace.edges) {
        times.add(time);
      }
    } else {
      for (const index of trace.samples.keys()) {
        times.add(index / trace.sampleRate);
      }
    }
  }
  return [...times].sort((left, right) => left - right);
}

export function toCsv(capture: Capture, names: Names): string {
  const entries = Object.entries(capture.traces);
  const header = ["time_s", ...entries.map(([id]) => names[id] ?? id)].join(",");
  const rows = csvTimes(capture).map((time) =>
    [
      time.toFixed(9),
      ...entries.map(([, trace]) =>
        trace.kind === "analog" ? voltageAt(trace, time).toFixed(4) : levelAt(trace, time),
      ),
    ].join(","),
  );
  return [header, ...rows, ""].join("\n");
}

export const toJson = (capture: Capture, names: Names): string =>
  JSON.stringify({ ...capture, names }, null, 2);

export function exportCapture(capture: Capture, names: Names, format: ExportFormat): string {
  const writers = { vcd: toVcd, csv: toCsv, json: toJson };
  return writers[format](capture, names);
}
