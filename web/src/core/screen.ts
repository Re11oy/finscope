export interface AppCounts {
  readonly captures: number;
  readonly events: number;
}

export interface ScreenLine {
  readonly font: "primary" | "secondary";
  readonly x: number;
  readonly y: number;
  readonly text: string;
}

export const SCREEN_WIDTH = 128;
export const SCREEN_HEIGHT = 64;

export const flipperScreen = ({ captures, events }: AppCounts): readonly ScreenLine[] => [
  { font: "primary", x: 2, y: 11, text: "Finscope" },
  { font: "secondary", x: 2, y: 24, text: "Open the Finscope page" },
  { font: "secondary", x: 2, y: 36, text: `Captures: ${captures}` },
  { font: "secondary", x: 2, y: 47, text: `Last: ${events} events` },
  { font: "secondary", x: 2, y: 60, text: "C0=16 C1=15 C3=7 GND=18" },
];
