import { describe, expect, it, vi } from "vitest";
import { levelAt, measureDigital } from "../core/signal";
import { demoDevice } from "./demo";

describe("demo device", () => {
  it("captures a window that starts before the trigger edge", async () => {
    vi.useFakeTimers();
    const pending = demoDevice.capture(
      { duration: 0.1, trigger: { channel: "D2", edge: "fall" }, preTrigger: 0.2, analog: true },
      new AbortController().signal,
    );
    await vi.runAllTimersAsync();
    const capture = await pending;
    vi.useRealTimers();
    const select = capture.traces.D2;
    const clock = capture.traces.D0;
    if (select?.kind !== "digital" || clock?.kind !== "digital") {
      throw new Error("expected digital traces");
    }
    expect(capture.trigger).toBeCloseTo(0.02);
    expect(levelAt(select, 0.019)).toBe(1);
    expect(levelAt(select, 0.021)).toBe(0);
    expect(measureDigital(clock, { from: 0, to: 0.1 }).frequency).toBeCloseTo(500);
    expect(capture.traces.D4).toBeUndefined();
    expect(capture.traces.A0?.kind).toBe("analog");
  });

  it("leaves the analog input out when it is off", async () => {
    vi.useFakeTimers();
    const pending = demoDevice.capture(
      { duration: 0.01, trigger: null, preTrigger: 0, analog: false },
      new AbortController().signal,
    );
    await vi.runAllTimersAsync();
    const capture = await pending;
    vi.useRealTimers();
    expect(capture.traces.A0).toBeUndefined();
  });
});
