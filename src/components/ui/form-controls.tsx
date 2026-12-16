"use client";

import * as React from "react";
import { Label as LabelPrimitive, Switch as SwitchPrimitive, Checkbox as CheckboxPrimitive, Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-md border-[1.5px] border-[rgba(31,59,51,0.32)] bg-white px-3.5 text-base text-ink placeholder:text-[#7a8680] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent disabled:opacity-60 aria-[invalid=true]:border-[#a33b2a]";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-11", className)} {...props} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, "min-h-24 py-2.5 leading-relaxed", className)} {...props} />;
});

const EMPTY = "__gv_empty__"; // Radix Select doesn't allow "" as an item value

type OptionData = { value: string; label: React.ReactNode; disabled?: boolean };

/** Reads <option> children so every form keeps the familiar select markup. */
function readOptions(children: React.ReactNode): OptionData[] {
  const out: OptionData[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
    if (child.type === React.Fragment) {
      out.push(...readOptions(props.children));
      return;
    }
    out.push({ value: String(props.value ?? ""), label: props.children, disabled: props.disabled });
  });
  return out;
}

/**
 * Designed dropdown used across the whole PWA (replaces the browser's default select).
 * Same API as a native <select>: pass <option> children, `value` and `onChange`.
 */
export function NativeSelect({
  className,
  children,
  value,
  onChange,
  disabled,
  id,
  "aria-label": ariaLabel,
}: {
  className?: string;
  children: React.ReactNode;
  value?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
}) {
  const options = readOptions(children);
  const current = String(value ?? "");
  const selected = options.find((o) => o.value === current);
  const placeholder = options.find((o) => o.value === "")?.label;
  return (
    <SelectPrimitive.Root
      value={current === "" ? EMPTY : current}
      onValueChange={(v) => onChange?.({ target: { value: v === EMPTY ? "" : v } })}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          fieldBase,
          "group flex h-11 items-center justify-between gap-2 text-left data-[placeholder]:text-ink-muted data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-accent/30",
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value placeholder={placeholder}>{selected?.label ?? placeholder}</SelectPrimitive.Value>
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-ink-muted transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="gv-select-content z-[120] max-h-[min(var(--radix-select-content-available-height),360px)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-rule bg-surface text-ink"
        >
          <SelectPrimitive.ScrollUpButton className="flex h-7 items-center justify-center text-ink-muted">
            <ChevronDown className="size-4 rotate-180" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value || EMPTY}
                value={o.value === "" ? EMPTY : o.value}
                disabled={o.disabled}
                className="relative flex min-h-10 cursor-pointer select-none items-center rounded-[10px] py-2 pl-3 pr-9 text-[0.92rem] outline-none transition-colors data-[disabled]:pointer-events-none data-[highlighted]:bg-primary/[0.06] data-[state=checked]:font-medium data-[disabled]:opacity-40"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center text-accent">
                  <Check className="size-4" strokeWidth={2.4} />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex h-7 items-center justify-center text-ink-muted">
            <ChevronDown className="size-4" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

/** Alias with a clearer name for new code. */
export const Select = NativeSelect;

export function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root className={cn("mb-1.5 block text-sm font-medium text-ink", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label?: React.ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children}
      {error ? <p className="mt-1.5 text-sm text-danger" role="alert">{error}</p> : hint ? <p className="mt-1.5 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-rule bg-muted transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4.5 translate-x-0.5 rounded-full bg-surface shadow-sm transition-transform duration-200 data-[state=checked]:translate-x-[22px]" />
    </SwitchPrimitive.Root>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn("flex size-5 shrink-0 items-center justify-center rounded-sm border border-primary/40 bg-surface data-[state=checked]:bg-primary data-[state=checked]:border-primary", className)}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-3.5 text-on-primary" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export function SwitchRow({ label, description, checked, onCheckedChange, disabled }: { label: string; description?: string; checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean }) {
  const id = React.useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-rule bg-surface px-4 py-3">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium">{label}</label>
        {description && <p className="text-xs text-ink-muted">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} />
    </div>
  );
}
