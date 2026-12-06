import { describe, expect, it } from "vitest";
import type { AnalogTrace, Capture, DigitalTrace } from "./signal";
import {
  activeChannels,
  appendCapture,
  findEdge,
  levelAt,
  measureAnalog,
  measureDigital,
  pulseAt,
  totalEdges,
  voltageAt,
  withTrigger,
} from "./signal";

const square: DigitalTrace = { kind: "digital", initial: 0, edges: [1, 2, 3, 4, 5, 6] };
const ramp: AnalogTrace = { kind: "analog", sampleRate: 10, samples: [0, 1, 2, 3, 4] };

describe("levelAt", () => {
  it("toggles on every edge and includes the edge instant", () => {
    expect([0.5, 1, 1.5, 2, 6.5].map((time) => levelAt(square, time))).toEqual([0, 1, 1, 0, 0]);
  });

  it("starts from the initial level", () => {
    expect(levelAt({ kind: "digital", initial: 1, edges: [1] }, 0)).toBe(1);
  });
});

describe("findEdge", () => {
  it("finds the next edge of the requested direction", () => {
    expect(findEdge(square, "rise", 1.5)).toBe(3);
    expect(findEdge(square, "fall", 0)).toBe(2);
    expect(findEdge(square, "rise", 1)).toBe(1);
  });

  it("returns null when the signal never moves that way again", () => {
    expect(findEdge(square, "rise", 5.5)).toBeNull();
  });
});

describe("pulseAt", () => {
  it("returns the stretch between neighbouring edges", () => {
    expect(pulseAt(square, 3.4, 10)).toEqual({ from: 3, to: 4 });
  });

  it("is bounded by the capture", () => {
    expect(pulseAt(square, 0.2, 10)).toEqual({ from: 0, to: 1 });
    expect(pulseAt(square, 8, 10)).toEqual({ from: 6, to: 10 });
  });
});

describe("measureDigital", () => {
  it("measures a square wave: period from rising edges, duty from high time", () => {
    expect(measureDigital(square, { from: 0, to: 7 })).toEqual({
      pulses: 3,
      period: 2,
      frequency: 0.5,
      duty: 3 / 7,
    });
  });

  it("measures a single selected pulse", () => {
    expect(measureDigital(square, { from: 3, to: 4 })).toEqual({
      pulses: 1,
      period: null,
      frequency: null,
      duty: 1,
    });
  });

  it("averages uneven periods", () => {
    const uneven: DigitalTrace = { kind: "digital", initial: 0, edges: [0, 1, 2, 3, 6, 7] };
    expect(measureDigital(uneven, { from: 0, to: 8 }).period).toBe(3);
  });
});

describe("analog", () => {
  it("interpolates between samples and clamps outside", () => {
    expect(voltageAt(ramp, 0.15)).toBeCloseTo(1.5);
    expect(voltageAt(ramp, -1)).toBe(0);
    expect(voltageAt(ramp, 9)).toBe(4);
  });

  it("measures min, max, mean and RMS over a window", () => {
    expect(measureAnalog(ramp, { from: 0.1, to: 0.3 })).toEqual({
      min: 1,
      max: 3,
      peakToPeak: 2,
      mean: 2,
      rms: Math.sqrt(14 / 3),
    });
  });

  it("has nothing to measure in an empty window", () => {
    expect(measureAnalog(ramp, { from: 0.11, to: 0.19 })).toBeNull();
  });
});

describe("appendCapture", () => {
  const chunk = (initial: 0 | 1, edges: number[], samples: number[]): Capture => ({
    duration: 1,
    trigger: 0.5,
    traces: {
      D0: { kind: "digital", initial, edges },
      A0: { kind: "analog", sampleRate: 2, samples },
    },
  });

  it("joins chunks on one time axis", () => {
    const joined = appendCapture(chunk(0, [0.25], [1, 2]), chunk(1, [0.5], [3, 4]), 10);
    expect(joined.duration).toBe(2);
    expect(joined.traces).toEqual({
      D0: { kind: "digital", initial: 0, edges: [0.25, 1.5] },
      A0: { kind: "analog", sampleRate: 2, samples: [1, 2, 3, 4] },
    });
    expect(joined.trigger).toBeNull();
  });

  it("keeps only the newest part and carries the level across the cut", () => {
    const joined = appendCapture(chunk(0, [0.25], [1, 2]), chunk(1, [0.5], [3, 4]), 1.5);
    expect(joined.duration).toBe(1.5);
    expect(joined.traces).toEqual({
      D0: { kind: "digital", initial: 1, edges: [1] },
      A0: { kind: "analog", sampleRate: 2, samples: [2, 3, 4] },
    });
  });

  it("starts from the first chunk", () => {
    expect(appendCapture(null, chunk(0, [0.25], [1, 2]), 10).duration).toBe(1);
  });
});

describe("totalEdges", () => {
  it("counts digital edges only", () => {
    expect(totalEdges({ duration: 1, trigger: null, traces: { D0: square, A0: ramp } })).toBe(6);
  });
});

describe("activeChannels", () => {
  it("keeps analog traces and digital traces with edges", () => {
    const flat: DigitalTrace = { kind: "digital", initial: 1, edges: [] };
    const capture: Capture = {
      duration: 7,
      trigger: null,
      traces: { A0: ramp, D0: square, D1: flat },
    };
    expect(activeChannels(capture)).toEqual(["A0", "D0"]);
  });
});

describe("withTrigger", () => {
  const capture: Capture = { duration: 7, trigger: null, traces: { D0: square } };

  it("marks the first matching edge after the start point", () => {
    expect(withTrigger(capture, "D0", "fall", 3)?.trigger).toBe(4);
  });

  it("returns null when the edge never comes", () => {
    expect(withTrigger(capture, "D0", "rise", 6)).toBeNull();
    expect(withTrigger(capture, "D9", "rise", 0)).toBeNull();
  });
});
