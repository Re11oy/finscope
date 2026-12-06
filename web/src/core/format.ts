export interface Units {
  readonly us: string;
  readonly ms: string;
  readonly s: string;
  readonly hz: string;
  readonly khz: string;
  readonly mhz: string;
}

function timeScale(seconds: number, units: Units) {
  const size = Math.abs(seconds);
  if (size < 1e-3) {
    return { factor: 1e6, digits: size < 1e-4 ? 1 : 0, unit: units.us };
  }
  if (size < 1) {
    return { factor: 1e3, digits: size < 1e-2 ? 3 : 2, unit: units.ms };
  }
  return { factor: 1, digits: 3, unit: units.s };
}

export function formatTime(seconds: number, units: Units, extraDigits = 0): string {
  const { factor, digits, unit } = timeScale(seconds, units);
  return `${(seconds * factor).toFixed(digits + extraDigits)} ${unit}`;
}

export const formatOffset = (seconds: number, units: Units, extraDigits = 0): string =>
  `${seconds > 0 ? "+" : ""}${formatTime(seconds, units, extraDigits)}`;

const MAX_EXTRA_DIGITS = 6;

export function formatOffsetPair(a: number, b: number, units: Units): readonly [string, string] {
  const { factor, digits } = timeScale(Math.max(Math.abs(a), Math.abs(b)), units);
  const step = 10 ** -digits / factor;
  const gap = Math.abs(b - a);
  const extra =
    gap > 0 ? Math.min(MAX_EXTRA_DIGITS, Math.max(0, Math.ceil(Math.log10(step / gap)))) : 0;
  return [formatOffset(a, units, extra), formatOffset(b, units, extra)];
}

export function formatFrequency(hertz: number, units: Units): string {
  if (hertz >= 1e6) {
    return `${(hertz / 1e6).toFixed(2)} ${units.mhz}`;
  }
  if (hertz >= 1e3) {
    return `${(hertz / 1e3).toFixed(2)} ${units.khz}`;
  }
  return `${hertz.toFixed(1)} ${units.hz}`;
}

export const formatVolts = (volts: number): string => `${volts.toFixed(2)} V`;

export const formatPercent = (fraction: number): string => `${Math.round(fraction * 100)} %`;
