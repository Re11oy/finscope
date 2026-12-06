import { Download, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import type { ExportFormat } from "./core/export";
import { download, fitView, zoomBy } from "./state/actions";
import { useMessages, useStore } from "./state/store";
import { AgentPanel } from "./ui/AgentPanel";
import { ChannelList } from "./ui/ChannelList";
import { DemoRibbon } from "./ui/Connection";
import { Dropdown, iconProps } from "./ui/controls";
import { Header } from "./ui/Header";
import { Measurements } from "./ui/Measurements";
import { Scope } from "./ui/Scope";
import { Setup } from "./ui/Setup";
import { StatusBar } from "./ui/StatusBar";
import { Toolbar } from "./ui/Toolbar";

const formats: readonly ExportFormat[] = ["vcd", "csv", "json"];
const ZOOM_STEP = 2;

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
      <main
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
      </main>
      <StatusBar />
    </div>
  );
}
