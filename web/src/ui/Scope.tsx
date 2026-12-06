import type { PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Span } from "../core/signal";
import { panView, timeToX, xToTime } from "../core/view";
import { selectPulse, setMarkers, zoomBy } from "../state/actions";
import { useChannels, useMessages, useStore } from "../state/store";
import { draw } from "./draw";
import type { Row } from "./layout";
import { layoutRows, RULER } from "./layout";

const GRAB = 12;
const WHEEL_ZOOM = 1.25;

type Drag =
  | { readonly kind: "marker"; readonly end: keyof Span }
  | { readonly kind: "select"; readonly channel: string; readonly anchor: number }
  | { readonly kind: "pan"; readonly x: number; readonly view: Span };

const rowAt = (rows: readonly Row[], y: number): Row | undefined =>
  rows.find((row) => y >= row.top && y < row.bottom);
const ordered = (first: number, second: number): Span => ({
  from: Math.min(first, second),
  to: Math.max(first, second),
});

export function Scope() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [width, setWidth] = useState(800);
  const state = useStore();
  const { units } = useMessages();
  const duration = state.capture?.duration ?? state.settings.duration;
  const channels = useChannels();
  const rows = useMemo(() => layoutRows(channels), [channels]);
  const height = rows.at(-1)?.bottom ?? RULER;

  useEffect(() => {
    const element = canvas.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 800));
    observer.observe(element);
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const view = useStore.getState().view;
      const anchor = xToTime(event.offsetX, view, element.clientWidth);
      zoomBy(event.deltaY > 0 ? WHEEL_ZOOM : 1 / WHEEL_ZOOM, anchor);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", wheel);
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!(element && context)) {
      return;
    }
    const ratio = window.devicePixelRatio;
    element.width = width * ratio;
    element.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(context, width, height, rows, state, units);
  }, [width, height, rows, state, units]);

  const position = (event: ReactPointerEvent) => ({
    x: event.nativeEvent.offsetX,
    y: event.nativeEvent.offsetY,
    time: Math.min(Math.max(xToTime(event.nativeEvent.offsetX, state.view, width), 0), duration),
  });

  const press = (event: ReactPointerEvent) => {
    const { x, y, time } = position(event);
    const row = rowAt(rows, y);
    const ends: readonly (keyof Span)[] = ["from", "to"];
    const end = ends.find(
      (candidate) => Math.abs(timeToX(state.markers[candidate], state.view, width) - x) < GRAB,
    );
    if (end && y < RULER) {
      drag.current = { kind: "marker", end };
    } else if (event.shiftKey && row) {
      drag.current = { kind: "select", channel: row.channel.id, anchor: time };
    } else {
      drag.current = { kind: "pan", x, view: state.view };
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const move = (event: ReactPointerEvent) => {
    const { x, time } = position(event);
    const active = drag.current;
    useStore.setState({ cursor: time });
    if (active?.kind === "marker") {
      setMarkers({ ...state.markers, [active.end]: time });
    } else if (active?.kind === "select") {
      useStore.setState({
        selection: { channel: active.channel, ...ordered(active.anchor, time) },
      });
    } else if (active?.kind === "pan") {
      const span = active.view.to - active.view.from;
      useStore.setState({ view: panView(active.view, ((active.x - x) / width) * span, duration) });
    }
  };

  return (
    <canvas
      ref={canvas}
      className="block w-full cursor-crosshair touch-none bg-panel"
      style={{ height }}
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerLeave={() => useStore.setState({ cursor: null })}
      onDoubleClick={(event) => {
        const row = rowAt(rows, event.nativeEvent.offsetY);
        if (row) {
          selectPulse(row.channel.id, xToTime(event.nativeEvent.offsetX, state.view, width));
        }
      }}
    />
  );
}
