import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { focusNote, setView } from "../state/actions";
import { useMessages, useStore } from "../state/store";
import { CopyAgentCommand } from "./AgentCommand";
import { describe } from "./agentLog";

const ACTIVE_MS = 60_000;
const TICK_MS = 1000;

export const clock = (at: number): string => new Date(at).toTimeString().slice(0, 8);

export function useAgentActivity(): { readonly last: number | null; readonly active: boolean } {
  const last = useStore((state) => state.agentSeen);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return { last, active: last !== null && now - last <= ACTIVE_MS };
}

export function AgentPanel() {
  const messages = useMessages();
  const log = useStore((state) => state.log);
  const notes = useStore((state) => state.notes);
  const names = useStore((state) => state.names);
  const { last } = useAgentActivity();
  const list = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useLayoutEffect(() => {
    if (list.current && pinned.current && log.length > 0) {
      list.current.scrollTop = list.current.scrollHeight;
    }
  }, [log.length]);
  return (
    <aside className="card sticky top-5 flex flex-col gap-3.5 px-4.5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="heading">{messages.agent}</h2>
          <div className="text-mute">
            {last === null ? messages.noActivity : `${messages.lastAction} ${clock(last)}`}
          </div>
        </div>
        <CopyAgentCommand />
      </div>
      {log.length > 0 && (
        <div
          ref={list}
          onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
            pinned.current = scrollHeight - scrollTop - clientHeight < 8;
          }}
          className="flex max-h-72 flex-col gap-[7px] overflow-y-auto border-y border-line2 py-3"
        >
          {log.map((entry) => (
            <button
              key={`${entry.at}${JSON.stringify(entry.event)}`}
              type="button"
              disabled={!entry.focus}
              className="grid grid-cols-[auto_1fr] gap-3 text-left text-dim enabled:hover:text-text"
              onClick={() => entry.focus && setView(entry.focus)}
            >
              <time className="whitespace-nowrap text-mute2">{clock(entry.at)}</time>
              <span className="text-text">{describe(entry.event, messages, names)}</span>
            </button>
          ))}
        </div>
      )}
      {notes.map((note) => (
        <div key={note.id} className="card px-[25px] py-[26px]">
          <div className="mb-2.5 text-[18px] font-medium">
            {[`N${note.id}`, note.title].filter(Boolean).join(" · ")}
          </div>
          {note.text && <p className="leading-[1.3]">{note.text}</p>}
          <button type="button" className="mt-2 text-orange" onClick={() => focusNote(note.time)}>
            {messages.show}
          </button>
        </div>
      ))}
    </aside>
  );
}
