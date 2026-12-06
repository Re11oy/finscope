import { describe, expect, it } from "vitest";
import type { Units } from "./format";
import {
  formatFrequency,
  formatOffset,
  formatOffsetPair,
  formatPercent,
  formatTime,
} from "./format";

const units: Units = { us: "µs", ms: "ms", s: "s", hz: "Hz", khz: "kHz", mhz: "MHz" };

describe("formatTime", () => {
  it("picks the unit that keeps the number readable", () => {
    expect(formatTime(7e-6, units)).toBe("7.0 µs");
    expect(formatTime(250e-6, units)).toBe("250 µs");
    expect(formatTime(0.002, units)).toBe("2.000 ms");
    expect(formatTime(0.0412, units)).toBe("41.20 ms");
    expect(formatTime(-0.02, units)).toBe("-20.00 ms");
    expect(formatTime(1.5, units)).toBe("1.500 s");
  });
});

describe("formatOffset", () => {
  it("signs times after the origin", () => {
    expect(formatOffset(0.0212, units)).toBe("+21.20 ms");
    expect(formatOffset(-0.0212, units)).toBe("-21.20 ms");
  });

  it("adds digits until two close times differ", () => {
    expect(formatOffsetPair(0.0112, 0.011207, units)).toEqual(["+11.200 ms", "+11.207 ms"]);
    expect(formatOffsetPair(0.002, 0.0045, units)).toEqual(["+2.000 ms", "+4.500 ms"]);
    expect(formatOffsetPair(0.01, 0.01, units)).toEqual(["+10.00 ms", "+10.00 ms"]);
  });
});

describe("formatFrequency", () => {
  it("scales to Hz, kHz and MHz", () => {
    expect(formatFrequency(50, units)).toBe("50.0 Hz");
    expect(formatFrequency(1500, units)).toBe("1.50 kHz");
    expect(formatFrequency(4_260_000, units)).toBe("4.26 MHz");
  });
});

describe("formatPercent", () => {
  it("rounds to whole percent", () => {
    expect(formatPercent(3 / 7)).toBe("43 %");
  });
});
