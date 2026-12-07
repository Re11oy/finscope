import type { Span } from "./signal";

export const MIN_SPAN = 20e-6;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export function zoomView(view: Span, factor: number, anchor: number, duration: number): Span {
  const span = clamp((view.to - view.from) * factor, Math.min(MIN_SPAN, duration), duration);
  const ratio = (anchor - view.from) / (view.to - view.from);
  const from = clamp(anchor - ratio * span, 0, duration - span);
  return { from, to: from + span };
}

export function panView(view: Span, delta: number, duration: number): Span {
  const span = view.to - view.from;
  const from = clamp(view.from + delta, 0, duration - span);
  return { from, to: from + span };
}

export function clampView(view: Span, duration: number): Span {
  const span = clamp(Math.abs(view.to - view.from), Math.min(MIN_SPAN, duration), duration);
  const from = clamp(Math.min(view.from, view.to), 0, duration - span);
  return { from, to: from + span };
}

export function clipSpan(span: Span, duration: number): Span | null {
  const from = Math.max(span.from, 0);
  const to = Math.min(span.to, duration);
  return from < to ? { from, to } : null;
}

export const timeToX = (time: number, view: Span, width: number): number =>
  ((time - view.from) / (view.to - view.from)) * width;

export const xToTime = (x: number, view: Span, width: number): number =>
  view.from + (x / width) * (view.to - view.from);

export function niceStep(span: number, ticks: number): number {
  const raw = span / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  return power * ([1, 2, 5].find((multiple) => multiple * power >= raw) ?? 10);
}
