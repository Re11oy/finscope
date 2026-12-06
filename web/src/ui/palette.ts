import type { ChannelInfo } from "../device/device";

export const palette = {
  orange: "#ff8200",
  green: "#05ce78",
  white: "#ffffff",
  ink: "#222",
  text: "#d9d9d9",
  mute: "rgba(255,255,255,0.5)",
  mute2: "#6d6d6d",
  grid: "#202224",
  line: "#2a2a2a",
  line2: "rgba(83,83,83,0.2)",
  hover: "rgba(255,255,255,0.5)",
  note: "rgba(255,255,255,0.5)",
  selection: "rgba(5,206,120,0.12)",
  selectionEdge: "rgba(5,206,120,0.9)",
} as const;

const digitalColors = [
  "#fff493",
  "#a5f4bf",
  "#98ceff",
  "#e1bba6",
  "#ff928b",
  "#ffbee9",
  "#2ed832",
  palette.text,
];

export function channelColor(channels: readonly ChannelInfo[], id: string): string {
  const index = channels.findIndex((channel) => channel.id === id);
  if (channels[index]?.kind !== "digital") {
    return palette.orange;
  }
  const digital = channels.slice(0, index).filter((channel) => channel.kind === "digital").length;
  return digitalColors[digital % digitalColors.length] ?? palette.text;
}
