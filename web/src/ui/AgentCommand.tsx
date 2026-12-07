import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useMessages } from "../state/store";
import { iconProps } from "./controls";

const COPIED_MS = 2000;

function agentCommand(): string {
  const page = `${window.location.origin}${window.location.pathname}`;
  const skill = new URL("finscope/SKILL.md", page).href;
  return [
    `Finscope is a logic analyzer page for Flipper Zero at ${page}`,
    `1. Read the skill at ${skill} and follow it.`,
    "2. Open the page in a browser you can run JavaScript in and call finscope.state().",
    '3. If state().device.kind is "demo", ask me to click Connect Flipper on the page once: only a person can pick the USB port.',
    "4. Run every experiment yourself: set it up, record and read the data on the page. I only wire the board, click Connect Flipper and press its buttons.",
  ].join("\n");
}

function useCopy(): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    void navigator.clipboard
      .writeText(agentCommand())
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), COPIED_MS);
      })
      .catch(() => setCopied(false));
  return [copied, copy];
}

export function CopyAgentCommand() {
  const messages = useMessages();
  const [copied, copy] = useCopy();
  return (
    <button type="button" className="pill whitespace-nowrap" onClick={copy}>
      {copied ? <Check {...iconProps} /> : <Copy {...iconProps} />}
      {copied ? messages.copied : messages.copyCommand}
    </button>
  );
}

export function AgentCommandBlock() {
  const messages = useMessages();
  const [copied, copy] = useCopy();
  return (
    <div className="flex items-start gap-4 rounded-[6px] bg-black px-4 py-[13px] text-[15px] leading-6 font-normal text-white">
      <code className="flex-1 font-[monospace] whitespace-pre-wrap">{agentCommand()}</code>
      <button
        type="button"
        aria-label={messages.copyCommand}
        title={messages.copyCommand}
        className="flex-none rounded-[6px] p-1 text-dim hover:text-white"
        onClick={copy}
      >
        {copied ? <Check {...iconProps} /> : <Copy {...iconProps} />}
      </button>
    </div>
  );
}
