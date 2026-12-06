import { describe, expect, it } from "vitest";
import { toCsv, toJson, toVcd } from "./export";
import type { Capture } from "./signal";

const capture: Capture = {
  duration: 0.003,
  trigger: 0.001,
  traces: {
    D0: { kind: "digital", initial: 1, edges: [0.001, 0.002] },
    A0: { kind: "analog", sampleRate: 1000, samples: [0.5, 1.5, 2.5] },
  },
};
const names = { D0: "CLK", A0: "VOUT" };

describe("toVcd", () => {
  it("writes a value change dump with nanosecond timestamps", () => {
    expect(toVcd(capture, names)).toBe(
      [
        "$timescale 1 ns $end",
        "$scope module finscope $end",
        "$var wire 1 ! CLK $end",
        '$var real 64 " VOUT $end',
        "$upscope $end",
        "$enddefinitions $end",
        "#0",
        "1!",
        'r0.5000 "',
        "#1000000",
        "0!",
        'r1.5000 "',
        "#2000000",
        "1!",
        'r2.5000 "',
        "#3000000",
        "",
      ].join("\n"),
    );
  });
});

describe("toCsv", () => {
  it("writes one row per moment anything changes", () => {
    expect(toCsv(capture, names)).toBe(
      [
        "time_s,CLK,VOUT",
        "0.000000000,1,0.5000",
        "0.001000000,0,1.5000",
        "0.002000000,1,2.5000",
        "0.003000000,1,2.5000",
        "",
      ].join("\n"),
    );
  });
});

describe("toJson", () => {
  it("round-trips the capture", () => {
    expect(JSON.parse(toJson(capture, names))).toEqual({ ...capture, names });
  });
});
