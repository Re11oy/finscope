import type { Units } from "../core/format";
import { formatOffset } from "../core/format";
import type { AnalogTrace, DigitalTrace, Span } from "../core/signal";
import { edgesBefore, levelAt, voltageAt } from "../core/signal";
import { niceStep, timeToX, xToTime } from "../core/view";
import type { State } from "../state/store";
import type { Row } from "./layout";
import { RULER } from "./layout";
import { channelColor, palette } from "./palette";

const INSET = 14;
const TICKS = 8;

interface Frame {
  readonly context: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly view: Span;
}

function line(frame: Frame, time: number, color: string, dash: number[] = []): void {
  const { context } = frame;
  const x = timeToX(time, frame.view, frame.width);
  context.strokeStyle = color;
  context.setLineDash(dash);
  context.beginPath();
  context.moveTo(x, RULER);
  context.lineTo(x, frame.height);
  context.stroke();
  context.setLineDash([]);
}

function flag(frame: Frame, time: number, color: string, text: string): void {
  const { context } = frame;
  const x = timeToX(time, frame.view, frame.width);
  const width = Math.max(20, context.measureText(text).width + 8);
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x - width / 2, 7, width, 18, 4);
  context.fill();
  context.fillStyle = palette.ink;
  context.font = "700 11px Inter, sans-serif";
  context.textAlign = "center";
  context.fillText(text, x, 20);
}

function ruler(frame: Frame, origin: number, units: Units): void {
  const { context, view, width, height } = frame;
  const step = niceStep(view.to - view.from, TICKS);
  context.font = "300 12px Inter, sans-serif";
  context.textAlign = "left";
  const first = Math.ceil((view.from - origin) / step);
  const last = Math.floor((view.to - origin) / step);
  for (let tick = first; tick <= last; tick += 1) {
    const x = timeToX(origin + tick * step, view, width);
    context.strokeStyle = palette.grid;
    context.beginPath();
    context.moveTo(x, RULER);
    context.lineTo(x, height);
    context.stroke();
    const label = tick === 0 ? "0" : formatOffset(tick * step, units);
    context.fillStyle = palette.mute;
    context.fillText(label, x + 4, 30);
  }
  context.strokeStyle = palette.line;
  context.beginPath();
  context.moveTo(0, RULER + 0.5);
  context.lineTo(width, RULER + 0.5);
  context.stroke();
}

function digital(frame: Frame, row: Row, trace: DigitalTrace): void {
  const { context, view, width } = frame;
  const y = (level: number): number => (level === 1 ? row.top + INSET : row.bottom - INSET);
  let level: number = levelAt(trace, view.from);
  context.beginPath();
  context.moveTo(0, y(level));
  for (const time of trace.edges.slice(edgesBefore(trace.edges, view.from))) {
    if (time > view.to) {
      break;
    }
    const x = timeToX(time, view, width);
    context.lineTo(x, y(level));
    level = 1 - level;
    context.lineTo(x, y(level));
  }
  context.lineTo(width, y(level));
  context.stroke();
}

function analog(frame: Frame, row: Row, trace: AnalogTrace, maxVolts: number): void {
  const { context, view, width } = frame;
  const y = (volts: number): number =>
    row.bottom - INSET - (volts / maxVolts) * (row.bottom - row.top - 2 * INSET);
  context.save();
  context.strokeStyle = palette.grid;
  context.lineWidth = 1;
  context.setLineDash([3, 4]);
  for (const volts of [0, maxVolts / 2, maxVolts]) {
    context.beginPath();
    context.moveTo(0, y(volts));
    context.lineTo(width, y(volts));
    context.stroke();
  }
  context.restore();
  context.fillStyle = palette.mute2;
  context.textAlign = "right";
  context.fillText(`${maxVolts} V`, width - 6, y(maxVolts) + 12);
  context.fillText("0 V", width - 6, y(0) - 4);
  context.beginPath();
  for (let x = 0; x <= width; x += 1) {
    context.lineTo(x, y(voltageAt(trace, xToTime(x, view, width))));
  }
  context.stroke();
}

function noContact(frame: Frame, row: Row): void {
  const { context } = frame;
  const middle = (row.top + row.bottom) / 2;
  context.save();
  context.setLineDash([2, 5]);
  context.strokeStyle = palette.mute2;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, middle);
  context.lineTo(frame.width, middle);
  context.stroke();
  context.restore();
}

function selection(frame: Frame, row: Row, span: Span): void {
  const { context, view, width } = frame;
  const left = timeToX(span.from, view, width);
  const size = timeToX(span.to, view, width) - left;
  context.fillStyle = palette.selection;
  context.fillRect(left, row.top + 4, size, row.bottom - row.top - 8);
  context.strokeStyle = palette.selectionEdge;
  context.setLineDash([4, 3]);
  context.strokeRect(left, row.top + 4, size, row.bottom - row.top - 8);
  context.setLineDash([]);
}

function drawRow(frame: Frame, row: Row, state: State): void {
  const { context } = frame;
  context.strokeStyle = palette.line2;
  context.beginPath();
  context.moveTo(0, row.bottom - 0.5);
  context.lineTo(frame.width, row.bottom - 0.5);
  context.stroke();
  if (state.selection?.channel === row.channel.id) {
    selection(frame, row, state.selection);
  }
  const trace = state.capture?.traces[row.channel.id];
  context.strokeStyle = channelColor(state.device.channels, row.channel.id);
  context.lineWidth = 1.6;
  if (trace?.kind === "digital") {
    digital(frame, row, trace);
  } else if (trace?.kind === "analog") {
    analog(frame, row, trace, state.device.maxVolts);
  } else if (state.capture) {
    noContact(frame, row);
  }
  context.lineWidth = 1;
}

export function draw(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  rows: readonly Row[],
  state: State,
  units: Units,
): void {
  const { capture, view, markers, cursor, notes } = state;
  const frame: Frame = { context, width, height, view };
  context.clearRect(0, 0, width, height);
  ruler(frame, capture?.trigger ?? 0, units);
  for (const row of rows) {
    drawRow(frame, row, state);
  }
  if (capture && capture.trigger !== null) {
    line(frame, capture.trigger, palette.orange, [5, 4]);
    flag(frame, capture.trigger, palette.orange, "T");
  }
  for (const note of notes) {
    line(frame, note.time, palette.note, [2, 3]);
    flag(frame, note.time, palette.text, `N${note.id}`);
  }
  if (capture) {
    line(frame, markers.from, palette.white);
    flag(frame, markers.from, palette.white, "A");
    line(frame, markers.to, palette.white);
    flag(frame, markers.to, palette.white, "B");
  }
  if (cursor !== null) {
    line(frame, cursor, palette.hover);
  }
}
