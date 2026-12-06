---
name: finscope
description: Drive the Finscope logic analyzer and oscilloscope page for Flipper Zero. Use to set up a capture, record signals, measure them and leave notes on the timeline.
---

# Finscope

Finscope is a web page that shows what a Flipper Zero sees on its GPIO pins. You control it from the page's JavaScript through `window.finscope`. Everything you do appears in the Agent panel, so the person can follow along.

## Connect

1. Open https://finscope.talaluev.me in a browser you can run JavaScript in. The skill is served next to the page at `finscope/SKILL.md`; locally run `npm run dev` in `web` and open `http://localhost:5173`.
2. Run `finscope.state()`. If it returns an object, you are connected to the page.
3. `state().device.kind` is `"demo"` (a built-in test signal) or `"flipper"` (a real Flipper Zero). `state().device.link` says why there is no Flipper: `idle` (not connected), `noApp` (the Finscope app is not running on Flipper: Apps -> GPIO -> Finscope; it installs from https://lab.flipper.net/apps/finscope), `outdated` (update the app from the same place), `unsupported` (the browser has no Web Serial, use Chrome or Edge).
4. Only a person can pick the USB port. If you need real signals and the device is the demo, ask the person to click Connect Flipper once. After that the page reconnects on its own.

All times are seconds from the start of the capture. Voltages are volts. Calls throw an `Error` whose message says what to fix.

## Calls

| Call | What it does |
| --- | --- |
| `finscope.state()` | Device (`kind`, `link`, `name`, `app`), limits (`analog` says whether the device has the analog input), channels of the device (`id`, `name`, `port`, `pin`, `connected`, live `value`, `hidden`), settings, current capture summary, view, markers, notes. |
| `finscope.configure({ mode, duration, trigger, preTrigger, analog, hidden })` | Change any subset. `analog`: `true` records `A0` on pin 2 and hides `D7` (same pin), `false` does the opposite. `mode`: `single`, `repeat`, `roll`. `duration`: one of `state().limits.durations`. `trigger`: `{ channel, edge }` with `edge` `rise` or `fall`, or `null` to start at once. `preTrigger`: share of the capture kept before the trigger, 0 to 0.5. `hidden`: channel ids not drawn for the person, for example `["D4", "D5"]`; hidden channels are still recorded, measured and exported. |
| `await finscope.capture()` | Record once with the current settings (mode must be `single`). Resolves with `{ duration, trigger, edges }`. With a trigger it waits until the edge happens. |
| `finscope.stop()` | Stop a running or waiting capture. |
| `finscope.measure({ from, to })` | Per channel. Digital: `pulses`, `period`, `frequency`, `duty`. Analog: `min`, `max`, `peakToPeak`, `mean`, `rms`. The span is optional. |
| `finscope.read({ from, to })` | Raw data per channel. Digital: `initial` level and `edges` (each edge toggles the level). Analog: `sampleRate`, `from`, `samples`. Ask for a narrow span. |
| `finscope.rename(channel, name)` | Give a channel a meaningful name, for example `finscope.rename("D0", "CLK")`. |
| `finscope.setView({ from, to })` | Zoom the timeline for the person. |
| `finscope.setMarkers({ from, to })` | Place markers A and B. |
| `finscope.addNote({ time, title, text })` | Pin a finding to the timeline. Returns the note id. |
| `finscope.removeNote(id)` | Remove a note. |
| `finscope.export("vcd" \| "csv" \| "json")` | The capture as text. |

## How to work

1. `state()` first. Use only channels with `connected: true`. A channel that is not connected has no wire on its pin.
2. Name the channels after what they carry, if the person told you.
3. Pick a trigger on the line that starts the event of interest, keep 10-20% before it, pick the shortest duration that fits the event.
4. `await capture()`, then `measure()` for the overview. Use `read()` on a narrow span only when you need exact edge times.
5. Report findings with `addNote()` at the exact time, so the person sees them on the timeline.

## Limits

- A real Flipper records 8 digital channels (`D0`-`D7`) and one analog input `A0`, 0 to 2.5 V on pin 2, up to 20 kHz (8192 samples per capture at most). `A0` takes the pin of `D7`, and while it records, edge times are about 1 us less precise; turn it off with `configure({ analog: false })` when only timing matters. The trigger works on digital channels only. The trigger is found in the page after each recording: the capture repeats until the edge falls inside it, so very rare events can take many tries.

- Analog input: 0 to `state().limits.maxVolts` volts.
- One capture holds up to `state().limits.maxEdges` edges and lasts at most the longest of `state().limits.durations`.

## Example

```js
finscope.configure({ mode: "single", duration: 0.1, trigger: { channel: "D2", edge: "fall" }, preTrigger: 0.2 });
await finscope.capture();
const { D0 } = finscope.measure();
finscope.addNote({ time: 0.0412, title: "Short pulse on DATA", text: "7 us low pulse while CS is active." });
```
