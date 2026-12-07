import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";

interface Option<Value> {
  readonly value: Value;
  readonly label: string;
  readonly icon?: ReactNode;
  readonly checked?: boolean;
}

interface ChoiceProps<Value> {
  readonly value: Value;
  readonly options: readonly Option<Value>[];
  readonly onChange: (value: Value) => void;
}

export function Segments<Value extends string>({
  value,
  options,
  onChange,
  disabled = false,
}: Omit<ChoiceProps<Value>, "value"> & {
  readonly value: Value | null;
  readonly disabled?: boolean;
}) {
  return (
    <div className={`inline-flex rounded-pill bg-panel p-[3px] ${disabled ? "opacity-50" : ""}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`flex items-center gap-1.5 rounded-[11px] px-3.5 py-[5px] text-sm disabled:cursor-default ${
            option.value === value
              ? "bg-panel3 font-semibold text-text"
              : "text-dim enabled:hover:bg-panel2"
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export const iconProps = { size: 16, strokeWidth: 1.5 } as const;

interface DropdownProps<Value> {
  readonly label: string;
  readonly text: string;
  readonly icon?: ReactNode;
  readonly value?: Value;
  readonly options: readonly Option<Value>[];
  readonly onChange: (value: Value) => void;
  readonly keepOpen?: boolean;
}

function optionClass(selected: boolean, active: boolean): string {
  if (selected) {
    return "bg-panel3";
  }
  return active ? "bg-panel2" : "";
}

export function Dropdown<Value extends string>({
  label,
  text,
  icon,
  value,
  options,
  onChange,
  keepOpen = false,
}: DropdownProps<Value>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (open) {
      list.current?.focus();
    }
  }, [open]);

  const show = () => {
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (index: number) => {
    const option = options[index];
    if (!keepOpen) {
      hide();
    }
    if (option) {
      onChange(option.value);
    }
  };
  const keys = new Map<string, () => void>([
    ["ArrowDown", () => setActive((index) => Math.min(index + 1, options.length - 1))],
    ["ArrowUp", () => setActive((index) => Math.max(index - 1, 0))],
    ["Home", () => setActive(0)],
    ["End", () => setActive(options.length - 1)],
    ["Enter", () => pick(active)],
    [" ", () => pick(active)],
    ["Escape", hide],
  ]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="pill gap-1"
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            show();
          }
        }}
      >
        {icon}
        {text}
        <svg
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`size-3.5 ${open ? "rotate-180" : ""}`}
        >
          <path d="M11 5.5L7 9.5L3 5.5" />
        </svg>
      </button>
      {open && (
        <div
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-${active}`}
          className="absolute top-full left-0 z-40 mt-2.5 flex min-w-full flex-col gap-0.5 rounded-pill border border-panel3 bg-bg p-2 outline-none"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            const option = (event.target as HTMLElement).closest<HTMLElement>("[data-index]");
            if (option) {
              pick(Number(option.dataset.index));
            }
          }}
          onBlur={(event) => {
            if (!root.current?.contains(event.relatedTarget)) {
              setOpen(false);
            }
          }}
          onKeyDown={(event) => {
            const action = keys.get(event.key);
            if (action) {
              event.preventDefault();
              action();
            }
          }}
        >
          {options.map((option, index) => (
            <div
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              className={`flex cursor-pointer items-center gap-2 rounded-lg p-2 text-[14px] leading-[22.4px] font-normal whitespace-nowrap ${optionClass(option.value === value, index === active)}`}
              data-index={index}
              onMouseEnter={() => setActive(index)}
            >
              {option.checked !== undefined && (
                <Check {...iconProps} className={option.checked ? "" : "invisible"} />
              )}
              {option.icon}
              {option.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Select<Value extends string>({
  value,
  options,
  onChange,
  label,
}: ChoiceProps<Value> & { readonly label: string }) {
  return (
    <Dropdown
      label={label}
      text={options.find((option) => option.value === value)?.label ?? ""}
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}

export function Field({
  label,
  badge,
  children,
}: {
  readonly label: string;
  readonly badge?: string | false;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-none flex-col gap-[7px]">
      <span className="label flex items-baseline gap-2 whitespace-nowrap">
        {label}
        {badge && <span className="text-[12px] font-medium text-orange uppercase">{badge}</span>}
      </span>
      {children}
    </div>
  );
}
