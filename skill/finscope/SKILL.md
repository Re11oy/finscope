---
name: finscope
description: Drive the Finscope logic analyzer and oscilloscope page for Flipper Zero. Use to set up a capture, record signals, measure them and leave notes on the timeline.
---

# Finscope

Finscope is a web page that shows what a Flipper Zero sees on its GPIO pins. You control it through `window.finscope` in the page. Everything you do appears in the Agent panel.

## Connect

1. Open the Finscope page you were given, local (such as http://localhost:5173) or hosted (https://finscope.talaluev.me), in a browser you can run JavaScript in.
2. Run `finscope.state()`.
3. `state().device.kind` is `demo` (test signal) or `flipper`. Without a Flipper, `state().device.link` says why: `idle` (not connected), `busy` (port open in another tab or program), `noApp` (start Apps -> GPIO -> Finscope on the Flipper; if it is missing, install `finscope.fap` from https://github.com/Re11oy/finscope/releases), `outdated` (update the app), `unsupported` (use Chrome or Edge).
4. Only a person can pick the USB port: ask them to click Connect Flipper once.

Times are seconds from the start of the capture, voltages are volts. A span `{ from, to }` is optional and trimmed to the capture. Calls throw an `Error` that says what to fix.

## Calls

| Call | What it does |
| --- | --- |
| `finscope.state()` | Device, limits, channels (`id`, `name`, `pin`, `connected`, `value`, `hidden`), settings, `run`, `error` (why the last recording failed, or `null`), capture summary, view, markers, notes, `language`. |
| `finscope.configure({ mode, duration, trigger, preTrigger, analog, hidden })` | Change any subset. `mode`: `single`, `repeat`, `roll`. `duration`: one of `limits.durations`. `trigger`: `{ channel, edge: "rise" \| "fall" }` or `null`. `preTrigger`: 0 to 0.5. `analog`: record `A0` instead of `D7`. |
| `finscope.configure({ hidden: ["D4", "D5"] })` | Hide channels from the person; they are still recorded. |
| `await finscope.capture()` | Record once (mode `single`), waiting for the trigger. Returns `{ duration, trigger, edges }`. |
| `finscope.start()` | Start recording in the current mode and return at once. |
| `finscope.stop()` | Stop recording. |
| `await finscope.levels()` | Current value per channel: 0 or 1, `A0` in volts. |
| `finscope.measure({ from, to })` | Digital: `pulses`, `period`, `frequency`, `duty`. Analog: `min`, `max`, `peakToPeak`, `mean`, `rms`. |
| `finscope.read({ from, to })` | Raw data: digital `initial` and `edges`, analog `sampleRate`, `from`, `samples`. Keep the span narrow. |
| `finscope.rename(channel, name)` | Name a channel, for example `rename("D0", "CLK")`. |
| `finscope.setView({ from, to })` | Zoom the timeline. |
| `finscope.setMarkers({ from, to })` | Place markers A and B. |
| `finscope.addNote({ time, title, text })` | Pin a finding to the timeline. Returns its id. |
| `finscope.updateNote(id, { time, title, text })` | Change a note. |
| `finscope.removeNote(id)` | Remove a note. |
| `finscope.export("vcd" \| "csv" \| "json")` | The capture as text. |

## How to work

You run every experiment yourself. The person only wires the board, clicks Connect Flipper and presses buttons on the board. Never ask them to change settings, click Capture or export a file: read the data with `measure()` and `read()`.

1. `state()` first. Use channels with a wire on them; on a real Flipper `connected` is `null`, so ask the person which pins are wired.
2. For each experiment call `configure()` with every setting: `mode`, `duration`, `trigger`, `preTrigger`, `analog`, `hidden` (hide the channels without a wire). The page starts with settings for the demo signal. `capture()` and `start()` refuse until you have set each one since the Flipper connected.
3. Name the channels after what they carry.
4. Trigger on the line that starts the event, keep 10-20% before it, pick the shortest duration that fits. Use `trigger: null` when there is no event to wait for.
5. If the event needs the person: for a state that lasts, such as a held button, ask them to hold it, wait for their answer, then `await capture()`. For a one-time event you trigger on, such as the press itself, set `mode: "single"`, call `start()` first, then ask for it and wait until `state().run` is `idle`; if `state().error` is not `null`, the recording failed and the capture on the page is the old one. Then `measure()`. Use `read()` only for exact edge times.
6. Report findings with `addNote()` at the exact time, in `state().language`.

## Limits

- A real Flipper has 8 digital inputs `D0`-`D7` (3.3 V logic, use a divider for 5 V) and `A0` on pin 2, 0 to 2.5 V, sharing the pin with `D7`.
- The board under test must share GND with the Flipper (pins 8, 11, 18).
- Power for the board under test: 3.3 V on pin 9, 5 V on pin 1.
- A capture holds up to `limits.maxEdges` edges.

## Example

```js
finscope.configure({ mode: "single", duration: 0.1, trigger: { channel: "D2", edge: "fall" }, preTrigger: 0.2, analog: false, hidden: ["D3", "D4", "D5", "D6", "D7"] });
finscope.rename("D0", "DATA");
finscope.rename("D2", "CS");
await finscope.capture();
const { D0 } = finscope.measure();
finscope.addNote({ time: 0.0412, title: "Short pulse on DATA", text: "7 us low pulse while CS is active." });
```
