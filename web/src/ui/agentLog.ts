import { formatOffsetPair, formatPercent, formatTime } from "../core/format";
import type { Span } from "../core/signal";
import type { Messages } from "../i18n";
import type { LogEvent, Settings } from "../state/store";

type Names = Readonly<Record<string, string>>;

const formatLevel = (id: string, value: number | null): string => {
  if (value === null) {
    return "—";
  }
  return id.startsWith("A") ? `${value.toFixed(2)} V` : String(value);
};

const edgeArrow = { rise: "↑", fall: "↓" } as const;

function describeHidden(
  hidden: readonly string[] | undefined,
  messages: Messages,
  names: Names,
): string {
  if (!hidden) {
    return "";
  }
  return hidden.length === 0
    ? messages.showAll
    : `${messages.log.hidden} ${hidden.map((id) => names[id] ?? id).join(", ")}`;
}

function describeSettings(patch: Partial<Settings>, messages: Messages, names: Names): string {
  const { trigger, duration, mode, preTrigger, analog, hidden } = patch;
  const parts = [
    trigger === null && `${messages.trigger} ${messages.none}`,
    trigger &&
      `${messages.trigger} ${names[trigger.channel] ?? trigger.channel} ${edgeArrow[trigger.edge]}`,
    duration !== undefined && formatTime(duration, messages.units).replace(/[.,]0+ /, " "),
    mode && messages.modes[mode],
    preTrigger !== undefined && `${messages.preTrigger} ${formatPercent(preTrigger)}`,
    analog !== undefined && `${messages.analog} ${messages.switch[analog ? "on" : "off"]}`,
    describeHidden(hidden, messages, names),
  ];
  return parts.filter(Boolean).join(" · ") || messages.log.unchanged;
}

export function describe(event: LogEvent, messages: Messages, names: Names): string {
  const { log, units } = messages;
  const offsets = (span: Span, origin: number) =>
    formatOffsetPair(span.from - origin, span.to - origin, units);
  switch (event.kind) {
    case "configure":
      return describeSettings(event.patch, messages, names);
    case "capture":
      return log.captured(event.edges);
    case "start":
      return `${log.started} · ${messages.modes[event.mode]}`;
    case "stop":
      return log.stopped;
    case "measure":
    case "read":
      return log[event.kind === "measure" ? "measured" : "read"](
        event.channels.map((id) => names[id] ?? id).join(", "),
      );
    case "rename":
      return log.renamed(event.channel, event.name);
    case "view": {
      const [from, to] = offsets(event.span, event.origin);
      return `${log.view} ${from} … ${to}`;
    }
    case "markers": {
      const [from, to] = offsets(event.span, event.origin);
      return `${log.markers} A ${from}, B ${to}`;
    }
    case "note":
      return `${log.note} N${event.id}`;
    case "error":
      return `${log.error} ${event.message}`;
    case "updateNote":
      return `${log.updatedNote} N${event.id}`;
    case "levels":
      return `${log.levels} ${Object.entries(event.values)
        .map(([id, value]) => `${names[id] ?? id} ${formatLevel(id, value)}`)
        .join(" · ")}`;
    case "removeNote":
      return `${log.removedNote} N${event.id}`;
    default:
      return `${log.exported} ${event.format.toUpperCase()}`;
  }
}
