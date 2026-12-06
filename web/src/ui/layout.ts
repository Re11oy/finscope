import type { ChannelInfo } from "../device/device";

export const RULER = 34;

export const rowHeight = (channel: ChannelInfo): number => (channel.kind === "analog" ? 120 : 56);

export interface Row {
  readonly channel: ChannelInfo;
  readonly index: number;
  readonly top: number;
  readonly bottom: number;
}

export function layoutRows(channels: readonly ChannelInfo[]): Row[] {
  let top = RULER;
  return channels.map((channel, index) => {
    const row = { channel, index, top, bottom: top + rowHeight(channel) };
    top = row.bottom;
    return row;
  });
}
