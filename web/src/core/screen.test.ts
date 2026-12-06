import { describe, expect, it } from "vitest";
import { flipperScreen } from "./screen";

describe("flipperScreen", () => {
  it("draws the lines of draw_cb in flipper/finscope.c", () => {
    expect(flipperScreen({ captures: 3, events: 72 })).toEqual([
      { font: "primary", x: 2, y: 11, text: "Finscope" },
      { font: "secondary", x: 2, y: 22, text: "Open the Finscope page" },
      { font: "secondary", x: 2, y: 32, text: "finscope.talaluev.me" },
      { font: "secondary", x: 2, y: 42, text: "Captures: 3" },
      { font: "secondary", x: 2, y: 52, text: "Last: 72 events" },
      { font: "secondary", x: 2, y: 62, text: "C0=16 C1=15 C3=7 GND=18" },
    ]);
  });
});
