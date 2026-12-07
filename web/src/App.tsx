import { Download, Maximize2, Rows3, ZoomIn, ZoomOut } from "lucide-react";
import type { ExportFormat } from "./core/export";
import {
  configure,
  download,
  fitView,
  showOnlyActive,
  toggleHidden,
  zoomBy,
} from "./state/actions";
import { useChannels, useDevice, useMessages, useStore } from "./state/store";
import { AgentPanel } from "./ui/AgentPanel";
import { ChannelList } from "./ui/ChannelList";
import { DemoRibbon } from "./ui/Connection";
import { Dropdown, iconProps } from "./ui/controls";
import { Header } from "./ui/Header";
import { Measurements } from "./ui/Measurements";
import { channelColor } from "./ui/palette";
import { Scope } from "./ui/Scope";
import { Setup } from "./ui/Setup";
import { StatusBar } from "./ui/StatusBar";
import { Toolbar } from "./ui/Toolbar";

const formats: readonly ExportFormat[] = ["vcd", "csv", "json"];
const ZOOM_STEP = 2;

function ChannelPicker() {
  const messages = useMessages();
  const device = useDevice();
  const channels = useChannels();
  const names = useStore((state) => state.names);
  const hidden = useStore((state) => state.settings.hidden);
  const shown = channels.filter(({ id }) => !hidden.includes(id)).length;
  const actions = new Map([
    ["active", showOnlyActive],
    ["all", () => configure({ hidden: [] })],
  ]);
  return (
    <Dropdown
      label={messages.channels}
      text={
        shown < channels.length
          ? `${messages.channels} ${shown}/${channels.length}`
          : messages.channels
      }
      icon={<Rows3 {...iconProps} />}
      keepOpen
      options={[
        { value: "active", label: messages.onlyActive, checked: false },
        { value: "all", label: messages.showAll, checked: false },
        ...channels.map(({ id }) => ({
          value: id,
          label: names[id] ?? id,
          checked: !hidden.includes(id),
          icon: (
            <i
              className="h-3.5 w-1 flex-none rounded-sm"
              style={{ background: channelColor(device.channels, id) }}
            />
          ),
        })),
      ]}
      onChange={(value) => (actions.get(value) ?? (() => toggleHidden(value)))()}
    />
  );
}

function Signals() {
  const messages = useMessages();
  return (
    <div className="card">
      <div className="flex items-center gap-3 border-b border-line2 px-4.5 py-3">
        <h2 className="heading">{messages.signals}</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            className="pill"
            aria-label={messages.zoomIn}
            title={messages.zoomIn}
            onClick={() => zoomBy(1 / ZOOM_STEP)}
          >
            <ZoomIn {...iconProps} />
          </button>
          <button
            type="button"
            className="pill"
            aria-label={messages.zoomOut}
            title={messages.zoomOut}
            onClick={() => zoomBy(ZOOM_STEP)}
          >
            <ZoomOut {...iconProps} />
          </button>
          <button type="button" className="pill" onClick={fitView}>
            <Maximize2 {...iconProps} />
            {messages.fit}
          </button>
        </div>
        <Dropdown
          label={messages.export}
          text={messages.export}
          icon={<Download {...iconProps} />}
          options={formats.map((format) => ({ value: format, label: format.toUpperCase() }))}
          onChange={download}
        />
        <ChannelPicker />
        <span className="ml-auto text-mute">{messages.keys}</span>
      </div>
      <div className="grid grid-cols-[256px_minmax(0,1fr)] overflow-hidden rounded-b-[8px]">
        <ChannelList />
        <Scope />
      </div>
    </div>
  );
}

export function App() {
  const agentOpen = useStore((state) => state.agentOpen);
  const setup = useStore((state) => state.setup);
  if (setup) {
    return <Setup />;
  }
  return (
    <div className="flex min-h-screen flex-col">
      <DemoRibbon />
      <Header />
      <main className="flex flex-1 flex-col">
        <div
          className={`grid flex-1 items-start gap-5 px-7 py-5 ${
            agentOpen ? "xl:grid-cols-[minmax(0,1fr)_340px]" : ""
          }`}
        >
          <section className="flex min-w-0 flex-col gap-5">
            <Toolbar />
            <Signals />
            <Measurements />
          </section>
          {agentOpen && <AgentPanel />}
        </div>
        <StatusBar />
      </main>
    </div>
  );
}
