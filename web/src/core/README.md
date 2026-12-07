# Core math

Pure functions, no UI. Time is in seconds, voltage in volts.

## Signals (`signal.ts`)

A digital trace is its level at time 0 plus a sorted list of edge times. Every edge toggles the level, so

- level at `t` = `(initial + number of edges ≤ t) mod 2`, found by binary search.
- a pulse is the stretch between two neighbouring edges.

Measurements over a span `[from, to)`:

- pulses = number of rising edges.
- period = `(last rise − first rise) / (rises − 1)`, the mean period.
- frequency = `1 / period`.
- high time (duty) = `time spent high / (to − from)`.

Analog traces are evenly spaced samples. A value between samples is linear interpolation. Over a span: min, max, peak to peak = `max − min`, mean = `Σv / n`, RMS = `√(Σv² / n)`.

A channel is active in a capture when it is analog or has at least one edge.

Roll mode joins chunks on one time axis and drops the oldest part, carrying the level across the cut.

References to compare against: sigrok `libsigrokdecode` decoders `timing` (period, frequency) and `pwm` (duty cycle); Scopy and OpenHantek for the analog statistics.

## View (`view.ts`)

- zoom keeps the time under the cursor in place: `from = anchor − ratio · span`, where `ratio` is the cursor position inside the old view.
- a span asked for by the agent is trimmed to `0 … duration`; nothing left means an error.
- ruler steps follow the 1-2-5 series (Heckbert's nice numbers, as in D3 ticks).

## Export (`export.ts`)

VCD follows the IEEE 1364 value change dump as written by sigrok `libsigrok/src/output/vcd.c`: 1 ns timescale, `wire` for digital, `real` for analog. Open the file in Surfer, GTKWave or PulseView.

## Flipper protocol (`protocol.ts`)

Bytes as described in `flipper/README.md`, integers little endian. A capture reply lists records of 8 levels and a CPU cycle count; seconds = `cycles / CPU Hz`. Channel `n` has an edge at every record where bit `n` differs from the previous record. The duration is the total cycle count over the same clock.

The app has no hardware trigger. `withTrigger` marks the first edge of the wanted direction after the pre-trigger share of the capture; when there is none, the page records again.

Protocol version 2 adds an analog block after the capture: u32 count, u32 sample period in CPU cycles, then u16 millivolts. Volts = `mV / 1000`, sample rate = `CPU Hz / period`. An empty block means the app had no memory for samples. References: `applications/examples/example_adc` in the Flipper Zero firmware and anfractuosity/flipperscope.

## Flipper screen (`screen.ts`)

`flipperScreen` returns the lines that `draw_cb` in `flipper/finscope.c` draws on the 128×64 screen: same text, same baseline coordinates, `FontPrimary` (helvB08) or `FontSecondary` (HaxrCorp 4089). `captures` and `events` mirror the app counters `captures` and `last_n`: one per capture request and the record count of the last reply.
