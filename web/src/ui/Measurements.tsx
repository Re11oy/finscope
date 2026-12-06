import type { ReactNode } from "react";
import type { Units } from "../core/format";
import { formatFrequency, formatPercent, formatTime, formatVolts } from "../core/format";
import { measureAnalog, measureDigital } from "../core/signal";
import { useChannels, useMessages, useStore } from "../state/store";
import { channelColor, palette } from "./palette";

const DASH = "—";

function markerValues(between: number | null, units: Units): readonly [string, string] {
  if (between === null) {
    return [DASH, DASH];
  }
  return [formatTime(between, units), between > 0 ? formatFrequency(1 / between, units) : DASH];
}

interface CardProps {
  readonly title: string;
  readonly color: string;
  readonly rows: readonly (readonly [string, string])[];
}

function Card({ title, color, rows }: CardProps): ReactNode {
  return (
    <div className="card px-4.5 py-4">
      <div className="mb-2.5 flex items-center gap-2">
        <i className="size-2.5 rounded-[3px]" style={{ background: color }} />
        <h2 className="heading">{title}</h2>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-mute">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Measurements() {
  const messages = useMessages();
  const { units } = messages;
  const { capture, markers, selection, view, names, device } = useStore();
  const analogChannel = useChannels().find((channel) => channel.kind === "analog");
  const [between, markerFrequency] = markerValues(
    capture ? Math.abs(markers.to - markers.from) : null,
    units,
  );

  const selected = selection && capture?.traces[selection.channel];
  const digital =
    selection && selected?.kind === "digital" ? measureDigital(selected, selection) : null;

  const analogTrace = analogChannel && capture?.traces[analogChannel.id];
  const analog = analogTrace?.kind === "analog" ? measureAnalog(analogTrace, view) : null;
  const volts = (value: number | undefined) => (value === undefined ? DASH : formatVolts(value));
  const titled = (title: string, id: string | undefined) =>
    id ? `${title} · ${names[id] ?? id}` : title;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <Card
        title={messages.markers}
        color={palette.white}
        rows={[
          [messages.between, between],
          [messages.frequency, markerFrequency],
        ]}
      />
      <Card
        title={titled(messages.selection, selection?.channel)}
        color={selection ? channelColor(device.channels, selection.channel) : palette.mute2}
        rows={[
          [
            messages.frequency,
            digital?.frequency ? formatFrequency(digital.frequency, units) : DASH,
          ],
          [messages.period, digital?.period ? formatTime(digital.period, units) : DASH],
          [messages.highTime, digital?.duty == null ? DASH : formatPercent(digital.duty)],
          [messages.pulses, digital ? String(digital.pulses) : DASH],
        ]}
      />
      <Card
        title={titled(messages.analog, analogChannel?.id)}
        color={channelColor(device.channels, analogChannel?.id ?? "")}
        rows={[
          [messages.min, volts(analog?.min)],
          [messages.max, volts(analog?.max)],
          [messages.peakToPeak, volts(analog?.peakToPeak)],
          [messages.average, volts(analog?.mean)],
        ]}
      />
    </div>
  );
}
