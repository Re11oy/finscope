import { describe, expect, it } from "vitest";
import {
  analogCaptureSize,
  CAPTURE_HEADER_SIZE,
  captureCount,
  captureRequest,
  captureSize,
  indexOfMagic,
  infoRequest,
  parseAnalog,
  parseCapture,
  parseInfo,
} from "./protocol";

const ascii = (text: string): number[] => Array.from(text, (char) => char.charCodeAt(0));
const u16 = (value: number): number[] => [value & 0xff, value >> 8];
const u32 = (value: number): number[] => [...u16(value & 0xffff), ...u16(value >>> 16)];

const HZ = 64_000_000;

function captureReply(records: readonly (readonly [number, number])[], total: number): Uint8Array {
  return Uint8Array.from([
    ...ascii("FLAD"),
    ...u32(records.length),
    ...u32(HZ),
    ...u32(total),
    ...records.flatMap(([levels, cycles]) => [levels, ...u32(cycles)]),
  ]);
}

describe("requests", () => {
  it("builds 8-byte frames", () => {
    expect(Array.from(infoRequest())).toEqual([...ascii("FLI"), 0, 0, 0, 0, 0]);
    expect(Array.from(captureRequest(0xff, 100, 10_000))).toEqual([
      ...ascii("FLC"),
      0xff,
      ...u16(100),
      ...u16(10_000),
    ]);
  });

  it("asks for analog with the A command", () => {
    expect(Array.from(captureRequest(0x7f, 10, 100, true).slice(0, 4))).toEqual([
      ...ascii("FLA"),
      0x7f,
    ]);
  });

  it("keeps the duration within what the app accepts", () => {
    expect(Array.from(captureRequest(1, 5000, 1)).slice(4, 6)).toEqual(u16(1000));
    expect(Array.from(captureRequest(1, 0.2, 1)).slice(4, 6)).toEqual(u16(1));
  });
});

describe("indexOfMagic", () => {
  it("skips bytes before the reply", () => {
    expect(indexOfMagic(Uint8Array.from([...ascii(">: FL"), ...ascii("FLA1")]), "FLA1")).toBe(5);
    expect(indexOfMagic(Uint8Array.from(ascii("FLA")), "FLA1")).toBe(-1);
  });
});

describe("parseInfo", () => {
  it("reads version, clock and buffer size", () => {
    const reply = Uint8Array.from([...ascii("FLA1"), 1, ...u32(HZ), ...u16(9000)]);
    expect(parseInfo(reply)).toEqual({ version: 1, hz: HZ, maxRecords: 9000 });
  });
});

describe("parseCapture", () => {
  const reply = captureReply(
    [
      [0b01, 0],
      [0b11, 64_000],
      [0b10, 128_000],
      [0b00, 192_000],
    ],
    6_400_000,
  );

  it("knows the record count and full size from the header", () => {
    expect(captureCount(reply)).toBe(4);
    expect(captureSize(reply.slice(0, CAPTURE_HEADER_SIZE))).toBe(reply.length);
  });

  it("turns level records into per-channel edges in seconds", () => {
    const capture = parseCapture(reply, ["D0", "D1", "D2"]);
    expect(capture.duration).toBeCloseTo(0.1);
    expect(capture.traces.D0).toEqual({ kind: "digital", initial: 1, edges: [0.002] });
    expect(capture.traces.D1).toEqual({ kind: "digital", initial: 0, edges: [0.001, 0.003] });
    expect(capture.traces.D2).toEqual({ kind: "digital", initial: 0, edges: [] });
  });
});

describe("parseAnalog", () => {
  const digital = captureReply([[0, 0]], 6_400_000);
  const reply = Uint8Array.from([
    ...digital,
    ...ascii("FLAA"),
    ...u32(3),
    ...u32(3200),
    ...u16(0),
    ...u16(1250),
    ...u16(2500),
  ]);

  it("waits for the analog header, then knows the full size", () => {
    expect(analogCaptureSize(digital)).toBe(digital.length + 12);
    expect(analogCaptureSize(reply.slice(0, digital.length + 12))).toBe(reply.length);
  });

  it("turns millivolts into volts and the period in cycles into a sample rate", () => {
    expect(parseAnalog(reply)).toEqual({
      kind: "analog",
      sampleRate: 20_000,
      samples: [0, 1.25, 2.5],
    });
  });

  it("reads an empty block when the app had no memory for samples", () => {
    const empty = Uint8Array.from([...digital, ...ascii("FLAA"), ...u32(0), ...u32(0)]);
    expect(parseAnalog(empty)).toEqual({ kind: "analog", sampleRate: 0, samples: [] });
  });
});
