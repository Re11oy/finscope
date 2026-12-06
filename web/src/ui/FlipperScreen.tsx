import { useEffect, useRef } from "react";
import { flipperScreen, SCREEN_HEIGHT, SCREEN_WIDTH } from "../core/screen";
import { useDevice, useStore } from "../state/store";

const fonts = { primary: "10px helvB08", secondary: "16px HaxrCorp" } as const;
const INK_ALPHA = 128;

function draw(canvas: HTMLCanvasElement, text: ReturnType<typeof flipperScreen>): void {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return;
  }
  context.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  for (const line of text) {
    context.font = fonts[line.font];
    let x = line.x;
    for (const char of line.text) {
      context.fillText(char, Math.round(x), line.y);
      x += context.measureText(char).width;
    }
  }
  const image = context.getImageData(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  for (let alpha = 3; alpha < image.data.length; alpha += 4) {
    image.data[alpha] = (image.data[alpha] ?? 0) >= INK_ALPHA ? 255 : 0;
  }
  context.putImageData(image, 0, 0);
}

export function FlipperScreen() {
  const device = useDevice();
  useStore((state) => state.capture);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { captures, events } = device.counts();

  useEffect(() => {
    const lines = flipperScreen({ captures, events });
    void Promise.all(Object.values(fonts).map((font) => document.fonts.load(font))).then(() => {
      if (canvas.current) {
        draw(canvas.current, lines);
      }
    });
  }, [captures, events]);

  return (
    <canvas
      ref={canvas}
      width={SCREEN_WIDTH}
      height={SCREEN_HEIGHT}
      className="h-32 w-64 flex-none rounded-[4px] bg-orange [image-rendering:pixelated]"
    />
  );
}
