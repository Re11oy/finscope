import {
  ANALOG_VERSION,
  analogCaptureSize,
  CAPTURE_HEADER_SIZE,
  CAPTURE_MAGIC,
  captureCount,
  captureRequest,
  captureSize,
  INFO_MAGIC,
  INFO_SIZE,
  indexOfMagic,
  infoRequest,
  parseAnalog,
  parseCapture,
  parseInfo,
} from "../core/protocol";
import type { AppCounts } from "../core/screen";
import type { Capture } from "../core/signal";
import { levelAt, withTrigger } from "../core/signal";
import type { CaptureRequest, ChannelInfo, Device, Reading } from "./device";

export const FLIPPER_USB: SerialPortFilter = { usbVendorId: 0x0483, usbProductId: 0x5740 };
export const PROTOCOL_VERSIONS: readonly number[] = [1, ANALOG_VERSION];

const ALL_CHANNELS = 0xff;
const DIGITAL_ONLY = 0x7f;
const BAUD_RATE = 230_400;
const INFO_TIMEOUT_MS = 1000;
const REPLY_MARGIN_MS = 3000;

const pins: readonly (readonly [string, number])[] = [
  ["PC0", 16],
  ["PC1", 15],
  ["PC3", 7],
  ["PB2", 6],
  ["PB3", 5],
  ["PA4", 4],
  ["PA6", 3],
  ["PA7", 2],
];

const digital: readonly ChannelInfo[] = pins.map(([port, pin], index) => ({
  id: `D${index}`,
  kind: "digital",
  name: `D${index}`,
  port,
  pin,
}));

const analogChannel: ChannelInfo = { id: "A0", kind: "analog", name: "A0", port: "PA7", pin: 2 };

const ids = digital.map((channel) => channel.id);

const join = (first: Uint8Array, second: Uint8Array): Uint8Array => {
  const joined = new Uint8Array(first.length + second.length);
  joined.set(first);
  joined.set(second, first.length);
  return joined;
};

function openLink(port: SerialPort, readable: ReadableStream<Uint8Array>) {
  const reader = readable.getReader();
  let buffer: Uint8Array = new Uint8Array(0);
  let closed = false;
  let wake: () => void = () => undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const link: { onClose: () => void } = { onClose: () => undefined };

  async function pump(): Promise<void> {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        return;
      }
      buffer = join(buffer, value);
      wake();
    }
  }

  void pump()
    .catch(() => undefined)
    .finally(() => {
      closed = true;
      wake();
      reader.releaseLock();
      void port.close().catch(() => undefined);
      link.onClose();
    });

  function take(magic: string, headerSize: number, size: (bytes: Uint8Array) => number) {
    const start = indexOfMagic(buffer, magic);
    const rest = start < 0 ? null : buffer.subarray(start);
    if (!rest || rest.length < headerSize || rest.length < size(rest)) {
      return null;
    }
    const reply = rest.slice(0, size(rest));
    buffer = rest.slice(reply.length);
    return reply;
  }

  const wait = (milliseconds: number): Promise<void> =>
    new Promise((resolve) => {
      wake = resolve;
      setTimeout(resolve, milliseconds);
    });

  async function reply(
    magic: string,
    headerSize: number,
    size: (bytes: Uint8Array) => number,
    timeoutMs: number,
  ): Promise<Uint8Array> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const found = take(magic, headerSize, size);
      if (found) {
        return found;
      }
      if (closed || Date.now() > deadline) {
        throw new Error("Flipper did not answer");
      }
      await wait(deadline - Date.now());
    }
  }

  async function send(frame: Uint8Array): Promise<void> {
    const writer = port.writable?.getWriter();
    await writer?.write(frame);
    writer?.releaseLock();
  }

  function exchange(
    frame: Uint8Array,
    magic: string,
    headerSize: number,
    size: (bytes: Uint8Array) => number,
    timeoutMs: number,
  ): Promise<Uint8Array> {
    const run = queue.then(async () => {
      buffer = new Uint8Array(0);
      await send(frame);
      return reply(magic, headerSize, size, timeoutMs);
    });
    queue = run.catch(() => undefined);
    return run;
  }

  return Object.assign(link, { exchange, close: () => reader.cancel() });
}

function withAnalog(capture: Capture, bytes: Uint8Array): Capture {
  const trace = parseAnalog(bytes);
  return trace.samples.length === 0
    ? capture
    : { ...capture, traces: { [analogChannel.id]: trace, ...capture.traces } };
}

export type Opened = Device | "noApp" | "outdated";

export async function openFlipper(port: SerialPort, onClose: () => void): Promise<Opened> {
  await port.open({ baudRate: BAUD_RATE });
  if (!port.readable) {
    await port.close();
    return "noApp";
  }
  const link = openLink(port, port.readable);
  const info = await link
    .exchange(infoRequest(), INFO_MAGIC, INFO_SIZE, () => INFO_SIZE, INFO_TIMEOUT_MS)
    .then(parseInfo)
    .catch(() => null);
  if (!(info && PROTOCOL_VERSIONS.includes(info.version))) {
    await link.close();
    return info ? "outdated" : "noApp";
  }
  link.onClose = onClose;
  const analogReady = info.version >= ANALOG_VERSION;
  const channels = analogReady ? [analogChannel, ...digital] : digital;

  let live: Record<string, Reading> = Object.fromEntries(
    channels.map(({ id }) => [id, { value: 0, active: false }]),
  );

  function remember(capture: Capture): void {
    live = Object.fromEntries(
      Object.entries(capture.traces).map(([id, trace]) => [
        id,
        trace.kind === "digital"
          ? { value: levelAt(trace, capture.duration), active: trace.edges.length > 0 }
          : { value: trace.samples.at(-1) ?? 0, active: false },
      ]),
    );
  }

  let counts: AppCounts = { captures: 0, events: 0 };

  async function once(milliseconds: number, analog: boolean): Promise<Capture> {
    const frame = analog
      ? captureRequest(DIGITAL_ONLY, milliseconds, info?.maxRecords ?? 0, true)
      : captureRequest(ALL_CHANNELS, milliseconds, info?.maxRecords ?? 0);
    const bytes = await link.exchange(
      frame,
      CAPTURE_MAGIC,
      CAPTURE_HEADER_SIZE,
      analog ? analogCaptureSize : captureSize,
      milliseconds + REPLY_MARGIN_MS,
    );
    counts = { captures: counts.captures + 1, events: captureCount(bytes) };
    return analog
      ? withAnalog(parseCapture(bytes, ids.slice(0, -1)), bytes)
      : parseCapture(bytes, ids);
  }

  async function capture(request: CaptureRequest, signal: AbortSignal): Promise<Capture> {
    const analog = request.analog && analogReady;
    for (;;) {
      const raw = await once(request.duration * 1000, analog);
      signal.throwIfAborted();
      remember(raw);
      const { trigger } = request;
      const fired =
        trigger &&
        withTrigger(raw, trigger.channel, trigger.edge, request.preTrigger * raw.duration);
      if (!trigger || fired) {
        return fired ?? raw;
      }
    }
  }

  return {
    kind: "flipper",
    name: "Flipper Zero",
    firmware: "—",
    app: String(info.version),
    maxEdges: info.maxRecords,
    maxVolts: 2.5,
    durations: [0.01, 0.1, 1],
    channels,
    capture,
    read: () => live,
    counts: () => counts,
    disconnect: () => void link.close(),
  };
}
