import { Usb } from "lucide-react";
import type { Messages } from "../i18n";
import { connect, disconnect } from "../state/connection";
import type { Link } from "../state/store";
import { useMessages, useStore } from "../state/store";
import { iconProps } from "./controls";

export type Tone = "ok" | "wait" | "bad" | "off";

const dots: Record<Tone, string> = {
  ok: "bg-green",
  wait: "bg-orange",
  bad: "bg-red",
  off: "bg-mute2",
};

export const linkTone: Record<Link, Tone> = {
  unsupported: "bad",
  idle: "off",
  connecting: "wait",
  busy: "bad",
  noApp: "bad",
  outdated: "bad",
  connected: "ok",
};

export function Status({ tone, text }: { readonly tone: Tone; readonly text: string }) {
  return (
    <span className="flex items-center gap-2 text-dim">
      <i className={`size-2 flex-none rounded-full ${dots[tone]}`} />
      {text}
    </span>
  );
}

type LinkAction = "connect" | "disconnect" | null;

interface LinkView {
  readonly tone: Tone;
  readonly text: string;
  readonly action: LinkAction;
}

export function linkView(link: Link, messages: Messages, deviceName: string): LinkView {
  if (link === "connected") {
    return { tone: "ok", text: deviceName, action: "disconnect" };
  }
  if (link === "idle") {
    return { tone: "off", text: messages.connect, action: "connect" };
  }
  const busy = link === "connecting" || link === "unsupported";
  return { tone: linkTone[link], text: messages.linkStatus[link], action: busy ? null : "connect" };
}

const run = (action: LinkAction): void => {
  if (action === "connect") {
    void connect();
  } else if (action === "disconnect") {
    disconnect();
  }
};

function useLinkView(): LinkView & { readonly messages: Messages } {
  const messages = useMessages();
  const link = useStore((state) => state.link);
  const name = useStore((state) => state.device.name);
  return { ...linkView(link, messages, name), messages };
}

export function LinkPill() {
  const { tone, text, action, messages } = useLinkView();
  const label = action === "disconnect" ? messages.disconnect : undefined;
  return (
    <button
      type="button"
      disabled={action === null}
      aria-label={label}
      title={label}
      className={`pill whitespace-nowrap disabled:cursor-default disabled:hover:bg-panel2 ${
        tone === "off" ? "font-medium text-orange" : ""
      }`}
      onClick={() => run(action)}
    >
      <i className={`size-2 flex-none rounded-full ${dots[tone]}`} />
      <Usb {...iconProps} />
      {text}
    </button>
  );
}

export function LinkButton() {
  const { action, messages } = useLinkView();
  if (action === null) {
    return null;
  }
  const connecting = action === "connect";
  return (
    <button
      type="button"
      className={`pill whitespace-nowrap ${connecting ? "font-medium text-orange" : ""}`}
      onClick={() => run(action)}
    >
      {connecting && <Usb {...iconProps} />}
      {connecting ? messages.connect : messages.disconnect}
    </button>
  );
}

export function DemoRibbon() {
  const messages = useMessages();
  const demo = useStore((state) => state.device.kind === "demo");
  if (!demo) {
    return null;
  }
  return (
    <div className="pointer-events-none fixed top-0 right-0 z-50 size-28 overflow-hidden">
      <div className="absolute top-[26px] -right-[38px] w-[160px] rotate-45 bg-orange py-1 text-center text-xs font-black tracking-[0.04em] text-[#222] uppercase">
        {messages.demo}
      </div>
    </div>
  );
}
