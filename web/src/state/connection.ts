import { demoDevice } from "../device/demo";
import { FLIPPER_USB, openFlipper } from "../device/flipper";
import { switchDevice } from "./actions";
import { useStore } from "./store";

const { getState, setState } = useStore;

let active: SerialPort | null = null;

function release(port: SerialPort): void {
  if (active === port) {
    active = null;
    switchDevice(demoDevice);
    setState({ link: "idle" });
  }
}

async function attach(port: SerialPort): Promise<boolean> {
  if (active) {
    return true;
  }
  setState({ link: "connecting" });
  const opened = await openFlipper(port, () => release(port)).catch(() => "noApp" as const);
  if (typeof opened === "string") {
    setState({ link: opened });
    return false;
  }
  active = port;
  switchDevice(opened);
  setState({ link: "connected" });
  return true;
}

async function attachAny(ports: readonly SerialPort[]): Promise<void> {
  for (const port of ports) {
    if (await attach(port)) {
      return;
    }
  }
}

export async function connect(): Promise<void> {
  const port = await navigator.serial.requestPort({ filters: [FLIPPER_USB] }).catch(() => null);
  if (port) {
    await attach(port);
  }
}

export const disconnect = (): void => getState().device.disconnect();

export async function watchFlipper(): Promise<void> {
  if (getState().link === "unsupported") {
    return;
  }
  navigator.serial.addEventListener("connect", (event) => {
    void attach(event.target as SerialPort);
  });
  await attachAny(await navigator.serial.getPorts());
}
