import { Unplug } from "lucide-react";
import { useEffect, useState } from "react";
import { formatVolts } from "../core/format";
import { levelAt, voltageAt } from "../core/signal";
import type { ChannelInfo, Device, Reading } from "../device/device";
import { rename } from "../state/actions";
import { useDevice, useMessages, useStore, useTracks } from "../state/store";
import { iconProps } from "./controls";
import { layoutRows, RULER } from "./layout";
import { channelColor } from "./palette";

const POLL_MS = 100;
function useLive(device: Device) {
  const [live, setLive] = useState(device.read);
  useEffect(() => {
    setLive(device.read());
    const timer = setInterval(() => setLive(device.read()), POLL_MS);
    return () => clearInterval(timer);
  }, [device]);
  return live;
}

function useValueAtCursor(channel: ChannelInfo): number | null {
  return useStore(({ capture, cursor }) => {
    const trace = capture?.traces[channel.id];
    if (cursor === null || !trace) {
      return null;
    }
    return trace.kind === "analog" ? voltageAt(trace, cursor) : levelAt(trace, cursor);
  });
}

function Name({ channel }: { readonly channel: ChannelInfo }) {
  const name = useStore((state) => state.names[channel.id] ?? channel.id);
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <button type="button" className="text-sm font-semibold" onClick={() => setEditing(true)}>
        {name}
      </button>
    );
  }
  return (
    <input
      ref={(input) => input?.select()}
      aria-label={channel.id}
      className="w-20 rounded bg-panel3 px-1 text-sm font-semibold text-text outline-none"
      defaultValue={name}
      onBlur={(event) => {
        rename(channel.id, event.target.value);
        setEditing(false);
      }}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
    />
  );
}

function Value({ channel, reading }: { readonly channel: ChannelInfo; readonly reading: Reading }) {
  const messages = useMessages();
  const atCursor = useValueAtCursor(channel);
  const recorded = useStore((state) => state.capture !== null);
  const value = atCursor ?? reading.value;
  const text = channel.kind === "analog" ? formatVolts(value) : messages.levels[value];
  return <span className="ml-2 min-w-[52px] text-right">{recorded ? text : "—"}</span>;
}

export function ChannelList() {
  const messages = useMessages();
  const device = useDevice();
  const live = useLive(device);
  const rows = layoutRows(useTracks());
  return (
    <div className="border-r border-line2">
      <div
        className="label flex items-center border-b border-line2 px-3.5"
        style={{ height: RULER }}
      >
        {messages.channel}
      </div>
      {rows.map(({ channel, top, bottom }) => {
        const reading = live[channel.id];
        return (
          <div
            key={channel.id}
            className={`flex items-center gap-2.5 border-b border-line2 px-3.5 ${
              reading ? "text-text" : "text-mute"
            }`}
            style={{ height: bottom - top }}
          >
            <i
              className="my-2.5 w-1 flex-none self-stretch rounded-sm"
              style={{ background: channelColor(device.channels, channel.id) }}
            />
            <div>
              <Name channel={channel} />
              <div className="whitespace-nowrap text-mute">
                {channel.id} · {channel.port} · pin {channel.pin}
              </div>
            </div>
            {reading ? (
              <>
                <i
                  className="ml-auto size-[7px] flex-none rounded-full"
                  style={{
                    background: reading.active
                      ? channelColor(device.channels, channel.id)
                      : "#2a2a2a",
                  }}
                />
                <Value channel={channel} reading={reading} />
              </>
            ) : (
              <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap">
                <Unplug {...iconProps} />
                {messages.noContact}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
