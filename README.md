# Finscope

Logic analyzer and oscilloscope for Flipper Zero, in the browser.

[![Interface](https://github.com/Re11oy/finscope/actions/workflows/interface.yml/badge.svg)](https://github.com/Re11oy/finscope/actions/workflows/interface.yml)
[![Flipper app](https://github.com/Re11oy/finscope/actions/workflows/flipper-app.yml/badge.svg)](https://github.com/Re11oy/finscope/actions/workflows/flipper-app.yml)

![Finscope interface](docs/interface.png)

The Flipper records its GPIO pins and sends them over USB. The web page draws the signals, measures them and exports them. An AI agent can drive the same page.

## What it does

- 8 digital channels with edge timestamps at CPU clock resolution (64 MHz).
- 1 analog input, 0 to 2.5 V on pin 2, up to 20 kHz.
- Captures of 10 ms, 100 ms or 1 s, up to 10 000 edges each.
- Single, repeat and roll modes; trigger on a rising or falling edge of any digital channel, with pre-trigger.
- Markers, pulse measurements, analog statistics, notes on the timeline.
- Export to VCD (PulseView, GTKWave, Surfer), CSV and JSON.
- A demo signal when no Flipper is connected.

What it does not do: inputs above 3.3 V, protocol decoding, a hardware trigger (the page finds the edge in each recording and records again until it is there).

## Run it

You need Node.js 24.22+ (or 22.23+, 26.12+) and Chrome or Edge (Web Serial).

1. Install the app on the Flipper from [Flipper Apps](https://lab.flipper.net/apps/finscope) (GPIO → Finscope), or copy `finscope.fap` from [Releases](https://github.com/Re11oy/finscope/releases) to `apps/GPIO` on the SD card.
2. Start the interface:

   ```
   git clone https://github.com/Re11oy/finscope.git
   cd finscope/web
   npm ci
   npm run dev
   ```

3. Open http://localhost:5173 in Chrome or Edge, start Finscope on the Flipper, connect it over USB and click Connect Flipper. Back exits the app and gives the USB port back.

A hosted copy of the same interface, built from `main`, is at [finscope.talaluev.me](https://finscope.talaluev.me) for when you do not want to run it yourself.

## Pins

| Channel | Port | Pin |
| --- | --- | --- |
| A0 (analog) | PA7 | 2 |
| D0 | PC0 | 16 |
| D1 | PC1 | 15 |
| D2 | PC3 | 7 |
| D3 | PB2 | 6 |
| D4 | PB3 | 5 |
| D5 | PA4 | 4 |
| D6 | PA6 | 3 |
| D7 | PA7 | 2 |
| GND | | 8, 11, 18 |
| 3.3 V out | | 9 |
| 5 V out | | 1 |

A0 and D7 share pin 2: the Analog switch picks one.

Connect a GND pin to the ground of the board under test. The digital inputs are 3.3 V logic: put a divider in front of 5 V signals. A0 reads 0 to 2.5 V.

Pin 9 gives 3.3 V, up to 1.2 A, and is on by default; it drops for a moment when the Flipper mounts the SD card or updates its firmware. Pin 1 gives 5 V from USB while the cable is plugged in, so it is there whenever Finscope runs.

## For agents

An AI agent can drive the page: set up a capture, record, measure and pin findings as notes on the timeline.

- Give the agent the link to your page, local (http://localhost:5173) or hosted. The page points it to its instructions, the skill [skill/finscope/SKILL.md](skill/finscope/SKILL.md), served at `/finscope/SKILL.md` on the same address. The setup screen also has a command to copy into the agent.
- The agent works in a browser that runs JavaScript, through `window.finscope`: `state()`, `configure()`, `capture()`, `measure()`, `read()`, `addNote()` and the rest listed in the skill. Everything it does shows up in the Agent panel.
- Only a person can pick the Flipper's USB port: click Connect Flipper once when the agent asks.

## Development

```
cd web
npm run check
```

```
cd flipper
ufbt
ufbt launch
```

The USB protocol is in [flipper/README.md](flipper/README.md), the math in [web/src/core/README.md](web/src/core/README.md).

Cloudflare Workers Builds deploys the interface on every push to `main` (root directory `web`, no build command, deploy command `npx cf deploy`, preview command `npx cf previews deploy`). GitHub Actions only checks it, on every push and pull request. The Flipper app is built by hand: Actions → Flipper app → Run workflow, optionally with a GitHub release.

## License

- Code: MIT, see [LICENSE](LICENSE).
- Flipper screen fonts in `web/src/fonts` keep their authors' licenses, see [NOTICE.md](web/src/fonts/NOTICE.md): helvB08 (FontStruct Non-Commercial License) and HaxrCorp 4089 by sahwar (CC BY-SA).
- Interface icons: Lucide, ISC license.
