import { Bot, Settings } from "lucide-react";
import type { Language } from "../i18n";
import { languages } from "../i18n";
import { useMessages, useStore } from "../state/store";
import { useAgentActivity } from "./AgentPanel";
import { LinkPill } from "./Connection";
import { iconProps, Select } from "./controls";

const languageOptions = Object.entries(languages).map(([value, label]) => ({
  value: value as Language,
  label,
}));

export function LanguageSelect() {
  const language = useStore((state) => state.language);
  return (
    <Select
      label="Language"
      value={language}
      options={languageOptions}
      onChange={(value) => useStore.setState({ language: value })}
    />
  );
}

export function Header() {
  const messages = useMessages();
  const agentOpen = useStore((state) => state.agentOpen);
  const { active } = useAgentActivity();
  const demo = useStore((state) => state.device.kind === "demo");
  return (
    <header
      className={`flex h-[53px] items-center gap-5 border-b border-line2 pl-7 ${demo ? "pr-24" : "pr-7"}`}
    >
      <div className="text-[26px] font-bold uppercase italic">Finscope</div>
      <div className="text-mute">{messages.tagline}</div>
      <div className="flex-1" />
      <LinkPill />
      <button
        type="button"
        className={`pill font-medium ${agentOpen ? "bg-orange/30 text-orange" : ""}`}
        onClick={() => useStore.setState({ agentOpen: !agentOpen })}
      >
        <i className={`size-2 rounded-full ${active ? "bg-green" : "bg-mute2"}`} />
        <Bot {...iconProps} />
        {messages.agent}
      </button>
      <button type="button" className="pill" onClick={() => useStore.setState({ setup: true })}>
        <Settings {...iconProps} />
        {messages.setup}
      </button>
      <LanguageSelect />
    </header>
  );
}
