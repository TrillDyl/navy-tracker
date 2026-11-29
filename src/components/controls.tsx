import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

export function Chip({
  selected,
  onClick,
  children,
  tone,
}: {
  selected?: boolean;
  onClick: () => void;
  children: ComponentChildren;
  tone?: string;
}) {
  return (
    <button
      type="button"
      class={`chip ${selected ? 'chip-on' : ''} ${tone ? `tone-${tone}` : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {selected && <Icon name="check" size={16} />}
      {children}
    </button>
  );
}

/** Segmented control for a small set of options. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div class="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={o.value === value}
          class={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
          key={String(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Tap counter: − value + (no typing). */
export function Counter({
  value,
  onChange,
  label,
  min = 0,
  max = 99,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  min?: number;
  max?: number;
}) {
  return (
    <div class="counter" role="group" aria-label={label}>
      <button
        type="button"
        class="icon-btn"
        aria-label={`${label}: minus one`}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
      >
        <Icon name="minus" />
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        class="icon-btn"
        aria-label={`${label}: plus one`}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Now / 5 / 10 / 15 / 30 min ago" presets plus a native date-time picker. */
export function TimePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const presets = [0, 5, 10, 15, 30, 60];
  const nowMs = Date.now();
  const diffMin = Math.round((nowMs - value.getTime()) / 60000);
  return (
    <div class="field">
      <span class="field-label">When</span>
      <div class="chip-row">
        {presets.map((m) => (
          <Chip
            key={m}
            selected={Math.abs(diffMin - m) < 1}
            onClick={() => onChange(new Date(Date.now() - m * 60000))}
          >
            {m === 0 ? 'Now' : m === 60 ? '1h ago' : `${m}m ago`}
          </Chip>
        ))}
      </div>
      <input
        type="datetime-local"
        class="input"
        aria-label="Exact date and time"
        value={toLocalInput(value)}
        max={toLocalInput(new Date(nowMs + 60 * 60000))}
        onInput={(e) => {
          const v = (e.currentTarget as HTMLInputElement).value;
          if (v) onChange(new Date(v));
        }}
      />
    </div>
  );
}

export function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label class="field">
      <span class="field-label">Note</span>
      <textarea
        class="input"
        rows={2}
        maxLength={1000}
        value={value}
        placeholder="Optional"
        onInput={(e) => onChange((e.currentTarget as HTMLTextAreaElement).value)}
      />
    </label>
  );
}
