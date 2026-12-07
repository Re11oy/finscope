import { Bot, ExternalLink, Globe, Package, Usb } from "lucide-react";
import type { ReactNode } from "react";
import { APP_URL } from "../links";
import { finishSetup } from "../state/actions";
import { useMessages, useStore } from "../state/store";
import { AgentCommandBlock } from "./AgentCommand";
import { clock, useAgentActivity } from "./AgentPanel";
import type { Tone } from "./Connection";
import { LinkButton, linkTone, Status } from "./Connection";
import { iconProps } from "./controls";
import { FlipperScreen } from "./FlipperScreen";
import { LanguageSelect } from "./Header";
import { Logo } from "./Logo";

interface RowProps {
  readonly label: string;
  readonly icon: ReactNode;
  readonly tone: Tone;
  readonly status: string;
  readonly children?: ReactNode;
  readonly detail?: ReactNode;
}

function Row({ label, icon, tone, status, children, detail }: RowProps) {
  return (
    <div className="grid grid-cols-[200px_minmax(0,1fr)_auto] items-center gap-4 px-5 py-4">
      <span className="flex items-center gap-2.5 text-[18px] font-medium">
        <span className="text-mute">{icon}</span>
        {label}
      </span>
      <Status tone={tone} text={status} />
      <div>{children}</div>
      {detail && <div className="col-span-3">{detail}</div>}
    </div>
  );
}

export function Setup() {
  const messages = useMessages();
  const link = useStore((state) => state.link);
  const app = useStore((state) => state.device.app);
  const connected = link === "connected";
  const agent = useAgentActivity();
  const usb = link === "noApp" || link === "outdated" || connected;
  const appLink = link === "busy" ? "idle" : link;
  return (
    <div className="flex min-h-screen items-center justify-center px-7 py-10">
      <div className="flex w-full max-w-[720px] flex-col gap-6">
        <div className="flex items-end gap-5">
          <div>
            <Logo className="text-[42px] leading-[1.25] text-white" />
            <div className="mt-2 text-sm text-mute">{messages.tagline}</div>
          </div>
          <div className="ml-auto">
            <LanguageSelect />
          </div>
        </div>
        <div className="card divide-y divide-line2">
          <Row
            label={messages.browser}
            icon={<Globe {...iconProps} />}
            tone={link === "unsupported" ? "bad" : "ok"}
            status={messages.browserStatus[link === "unsupported" ? "missing" : "ok"]}
          />
          <Row
            label={messages.flipper}
            icon={<Usb {...iconProps} />}
            tone={usb ? "ok" : linkTone[link]}
            status={messages.flipperStatus[link]}
          >
            <LinkButton />
          </Row>
          <Row
            label={messages.flipperApp}
            icon={<Package {...iconProps} />}
            tone={linkTone[appLink]}
            status={
              connected ? `${messages.appStatus.connected} · v${app}` : messages.appStatus[appLink]
            }
          >
            {connected ? (
              <FlipperScreen />
            ) : (
              <a href={APP_URL} target="_blank" rel="noreferrer" className="pill">
                <ExternalLink {...iconProps} />
                Flipper Apps
              </a>
            )}
          </Row>
          <Row
            label={messages.agent}
            icon={<Bot {...iconProps} />}
            tone={agent.active ? "ok" : "off"}
            status={
              agent.last === null
                ? messages.optional
                : `${messages.lastAction} ${clock(agent.last)}`
            }
            detail={<AgentCommandBlock />}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={finishSetup}
            className={connected ? "action" : "pill px-5 py-3"}
          >
            {connected ? messages.open : messages.skip}
          </button>
        </div>
      </div>
    </div>
  );
}
