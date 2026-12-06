import type { AnalogTrace, Capture, DigitalTrace, Level } from "./signal";

export const INFO_MAGIC = "FLA1";
export const CAPTURE_MAGIC = "FLAD";
export const ANALOG_MAGIC = "FLAA";
export const INFO_SIZE = 11;
export const CAPTURE_HEADER_SIZE = 16;
export const RECORD_SIZE = 5;
export const ANALOG_HEADER_SIZE = 12;
export const SAMPLE_SIZE = 2;
export const ANALOG_VERSION = 2;
export const MAX_CAPTURE_MS = 1000;

export interface Info {
  readonly version: number;
  readonly hz: number;
  readonly maxRecords: number;
}

const ascii = (text: string): number[] => Array.from(text, (char) => char.charCodeAt(0));

const view = (bytes: Uint8Array): DataView =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

const low = (value: number): number => value & 0xff;
const high = (value: number): number => (value >> 8) & 0xff;

export const infoRequest = (): Uint8Array => Uint8Array.from([...ascii("FLI"), 0, 0, 0, 0, 0]);

export function captureRequest(
  mask: number,
  milliseconds: number,
  maxRecords: number,
  analog = false,
): Uint8Array {
  const duration = Math.min(Math.max(Math.round(milliseconds), 1), MAX_CAPTURE_MS);
  return Uint8Array.from([
    ...ascii(analog ? "FLA" : "FLC"),
    mask,
    low(duration),
    high(duration),
    low(maxRecords),
    high(maxRecords),
  ]);
}

export function indexOfMagic(bytes: Uint8Array, magic: string): number {
  const wanted = ascii(magic);
  for (let start = 0; start + wanted.length <= bytes.length; start += 1) {
    if (wanted.every((byte, offset) => bytes[start + offset] === byte)) {
      return start;
    }
  }
  return -1;
}

export function parseInfo(bytes: Uint8Array): Info {
  const data = view(bytes);
  return {
    version: data.getUint8(4),
    hz: data.getUint32(5, true),
    maxRecords: data.getUint16(9, true),
  };
}

export const captureCount = (header: Uint8Array): number => view(header).getUint32(4, true);

export const captureSize = (header: Uint8Array): number =>
  CAPTURE_HEADER_SIZE + RECORD_SIZE * captureCount(header);

export function analogCaptureSize(bytes: Uint8Array): number {
  const analog = captureSize(bytes);
  const header = analog + ANALOG_HEADER_SIZE;
  return bytes.length < header
    ? header
    : header + SAMPLE_SIZE * captureCount(bytes.subarray(analog));
}

export function parseAnalog(bytes: Uint8Array): AnalogTrace {
  const digital = view(bytes);
  const hz = digital.getUint32(8, true);
  const data = view(bytes.subarray(captureSize(bytes)));
  const count = data.getUint32(4, true);
  const period = data.getUint32(8, true);
  return {
    kind: "analog",
    sampleRate: period > 0 ? hz / period : 0,
    samples: Array.from(
      { length: count },
      (_, index) => data.getUint16(ANALOG_HEADER_SIZE + index * SAMPLE_SIZE, true) / 1000,
    ),
  };
}

export function parseCapture(bytes: Uint8Array, channels: readonly string[]): Capture {
  const data = view(bytes);
  const count = data.getUint32(4, true);
  const hz = data.getUint32(8, true);
  const record = (index: number) => {
    const offset = CAPTURE_HEADER_SIZE + index * RECORD_SIZE;
    return { levels: data.getUint8(offset), time: data.getUint32(offset + 1, true) / hz };
  };
  const records = Array.from({ length: count }, (_, index) => record(index));
  const first = records[0]?.levels ?? 0;
  const trace = (bit: number): DigitalTrace => ({
    kind: "digital",
    initial: ((first >> bit) & 1) as Level,
    edges: records
      .filter(
        (current, index) =>
          index > 0 && ((current.levels ^ (records[index - 1]?.levels ?? 0)) >> bit) & 1,
      )
      .map((current) => current.time),
  });
  return {
    duration: data.getUint32(12, true) / hz,
    trigger: null,
    traces: Object.fromEntries(channels.map((id, bit) => [id, trace(bit)])),
  };
}
