import { describe, expect, it } from "vitest";
import {
  clampView,
  clipSpan,
  MIN_SPAN,
  niceStep,
  panView,
  timeToX,
  xToTime,
  zoomView,
} from "./view";

describe("zoomView", () => {
  it("keeps the anchor time under the cursor", () => {
    const view = { from: 0, to: 0.1 };
    const zoomed = zoomView(view, 0.5, 0.025, 0.1);
    expect(zoomed.to - zoomed.from).toBeCloseTo(0.05);
    expect(timeToX(0.025, zoomed, 800)).toBeCloseTo(timeToX(0.025, view, 800));
  });

  it("never leaves the capture or goes below the minimum span", () => {
    expect(zoomView({ from: 0.02, to: 0.04 }, 100, 0.03, 0.1)).toEqual({ from: 0, to: 0.1 });
    const deep = zoomView({ from: 0, to: 0.1 }, 1e-9, 0.05, 0.1);
    expect(deep.to - deep.from).toBeCloseTo(MIN_SPAN);
  });
});

describe("panView", () => {
  it("moves and stops at the edges", () => {
    expect(panView({ from: 0.02, to: 0.04 }, 0.01, 0.1)).toEqual({ from: 0.03, to: 0.05 });
    expect(panView({ from: 0.02, to: 0.04 }, -1, 0.1)).toEqual({ from: 0, to: 0.02 });
    expect(panView({ from: 0.02, to: 0.04 }, 1, 0.1)).toEqual({ from: 0.08, to: 0.1 });
  });
});

describe("clampView", () => {
  it("orders the ends and keeps them inside the capture", () => {
    expect(clampView({ from: 0.08, to: -1 }, 0.1)).toEqual({ from: 0, to: 0.1 });
  });
});

describe("clipSpan", () => {
  it("trims the span to the capture and drops an empty one", () => {
    expect(clipSpan({ from: -0.01, to: 0.5 }, 0.1)).toEqual({ from: 0, to: 0.1 });
    expect(clipSpan({ from: 0.2, to: 0.5 }, 0.1)).toBeNull();
  });
});

describe("coordinates", () => {
  it("round-trips between time and pixels", () => {
    const view = { from: 0.02, to: 0.07 };
    expect(xToTime(timeToX(0.033, view, 640), view, 640)).toBeCloseTo(0.033);
  });
});

describe("niceStep", () => {
  it("picks 1-2-5 steps", () => {
    expect(niceStep(0.1, 8)).toBeCloseTo(0.02);
    expect(niceStep(1, 8)).toBeCloseTo(0.2);
    expect(niceStep(0.03, 8)).toBeCloseTo(0.005);
    expect(niceStep(7, 8)).toBeCloseTo(1);
  });
});
