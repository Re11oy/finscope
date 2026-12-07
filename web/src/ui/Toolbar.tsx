import { formatTime } from "../core/format";
import type { EdgeKind } from "../core/signal";
import { hasAnalog } from "../device/device";
import type { Messages, Mode } from "../i18n";
import { configure, start, stop } from "../state/actions";
import type { Run, Settings } from "../state/store";
import { useChannels, useDevice, useMessages, useStore } from "../state/store";
import { Field, Segments, Select } from "./controls";

const NONE = "none";
const modes: readonly Mode[] = ["single", "repeat", "roll"];
const edges: readonly EdgeKind[] = ["rise", "fall"];
const switches = ["off", "on"] as const;
const edgePaths: Record<EdgeKind, string> = { rise: "M2 11H7V3H12", fall: "M2 3H7V11H12" };

function EdgeIcon({ kind }: { readonly kind: EdgeKind }) {
  return (
    <svg
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-3.5"
    >
      <path d={edgePaths[kind]} />
    </svg>
  );
}

const captureLabel: Record<Run, (messages: Messages) => string> = {
  idle: (messages) => messages.capture,
  waiting: (messages) => messages.waiting,
  repeat: (messages) => messages.stop,
  roll: (messages) => messages.stop,
};

function Hint() {
  const messages = useMessages();
  const settings = useStore((state) => state.settings);
  const names = useStore((state) => state.names);
  const error = useStore((state) => state.error);
  if (error) {
    return (
      <p className="basis-full text-red">
        {messages.log.error} {error}
      </p>
    );
  }
  const { trigger, mode } = settings;
  const startHint =
    trigger && mode !== "roll"
      ? messages.startOn(names[trigger.channel] ?? trigger.channel, trigger.edge)
      : messages.startNow;
  return (
    <p className="basis-full text-mute">
      {startHint} {messages.modeHints[mode]}
    </p>
  );
}

export function Toolbar() {
  const messages = useMessages();
  const device = useDevice();
  const live = device.read();
  const triggerChannels = useChannels().filter(
    (channel) => channel.kind === "digital" && live[channel.id] !== null,
  );
  const settings = useStore((state) => state.settings);
  const names = useStore((state) => state.names);
  const run = useStore((state) => state.run);
  const agentSet = useStore((state) => state.agentSet);
  const marked = (key: keyof Settings) => agentSet.includes(key) && messages.setByAgent;
  const busy = run !== "idle";
  const edge = settings.trigger?.edge ?? "fall";

  return (
    <div className="card flex flex-wrap items-end gap-5.5 px-4.5 py-4">
      <button type="button" onClick={() => (busy ? stop() : void start())} className="action">
        <i className={`size-2.5 rounded-full bg-[#222] ${busy ? "animate-pulse" : ""}`} />
        {run === "waiting" && !settings.trigger ? messages.recording : captureLabel[run](messages)}
      </button>
      <Field label={messages.mode} badge={marked("mode")}>
        <Segments
          value={settings.mode}
          options={modes.map((mode) => ({ value: mode, label: messages.modes[mode] }))}
          onChange={(mode) => configure({ mode })}
        />
      </Field>
      <Field label={messages.analog} badge={marked("analog")}>
        <Segments
          value={settings.analog && hasAnalog(device) ? "on" : "off"}
          disabled={!hasAnalog(device)}
          options={switches.map((state) => ({ value: state, label: messages.switch[state] }))}
          onChange={(state) => configure({ analog: state === "on" })}
        />
      </Field>
      <Field label={messages.length} badge={marked("duration")}>
        <Select
          label={messages.length}
          value={String(settings.duration)}
          options={device.durations.map((duration) => ({
            value: String(duration),
            label: formatTime(duration, messages.units).replace(/[.,]0+ /, " "),
          }))}
          onChange={(duration) => configure({ duration: Number(duration) })}
        />
      </Field>
      <Field label={messages.trigger} badge={marked("trigger")}>
        <div className="flex items-center gap-2">
          <Select
            label={messages.trigger}
            value={settings.trigger?.channel ?? NONE}
            options={[
              { value: NONE, label: messages.none },
              ...triggerChannels.map(({ id }) => ({
                value: id,
                label: names[id] && names[id] !== id ? `${id} ${names[id]}` : id,
              })),
            ]}
            onChange={(channel) =>
              configure({ trigger: channel === NONE ? null : { channel, edge } })
            }
          />
          <Segments
            value={settings.trigger ? edge : null}
            disabled={!settings.trigger}
            options={edges.map((kind) => ({
              value: kind,
              label: messages.edges[kind],
              icon: <EdgeIcon kind={kind} />,
            }))}
            onChange={(kind) =>
              settings.trigger && configure({ trigger: { ...settings.trigger, edge: kind } })
            }
          />
        </div>
      </Field>
      <Field
        label={`${messages.preTrigger} · ${Math.round(settings.preTrigger * 100)}%`}
        badge={marked("preTrigger")}
      >
        <div className="flex h-9 items-center">
          <input
            type="range"
            aria-label={messages.preTrigger}
            className="w-[110px] accent-orange"
            min={0}
            max={0.5}
            step={0.05}
            value={settings.preTrigger}
            onChange={(event) => configure({ preTrigger: Number(event.target.value) })}
          />
        </div>
      </Field>
      <Hint />
    </div>
  );
}
