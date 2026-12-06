import { formatTime } from "../core/format";
import { totalEdges } from "../core/signal";
import { APP_URL } from "../links";
import { useDevice, useMessages, useStore } from "../state/store";

export function StatusBar() {
  const messages = useMessages();
  const device = useDevice();
  const capture = useStore((state) => state.capture);
  const cursor = useStore((state) => state.cursor);
  const edges = capture ? totalEdges(capture) : 0;
  const sinceTrigger = cursor === null ? null : cursor - (capture?.trigger ?? 0);
  return (
    <footer className="sticky bottom-0 flex flex-wrap items-center gap-7 border-t border-line2 bg-bg px-7 py-2 text-mute">
      <span className="flex items-center gap-2">
        {messages.buffer}
        <span className="h-1 w-[90px] overflow-hidden rounded-sm bg-panel3">
          <i
            className="block h-full min-w-[3px] bg-orange"
            style={{ width: `${(edges / device.maxEdges) * 100}%` }}
          />
        </span>
        <b className="font-normal text-text">
          {edges} / {device.maxEdges.toLocaleString("en").replace(",", " ")}
        </b>
        {messages.edgeCount}
      </span>
      <span>
        {messages.recorded}{" "}
        <b className="font-normal text-text">
          {capture ? formatTime(capture.duration, messages.units) : "—"}
        </b>
      </span>
      <span>
        {messages.cursor}{" "}
        <b className="font-normal text-text">
          {sinceTrigger === null
            ? "—"
            : `${sinceTrigger >= 0 ? "+" : ""}${formatTime(sinceTrigger, messages.units)}`}
        </b>
      </span>
      <span className="ml-auto text-mute2">
        {messages.firmware} {device.firmware} ·{" "}
        <a href={APP_URL} target="_blank" rel="noreferrer" className="hover:text-text">
          {messages.flipperApp} {device.app}
        </a>
      </span>
    </footer>
  );
}
