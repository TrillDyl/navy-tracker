import { useCallback, useState } from 'preact/hooks';
import { logEvent, restore, softDelete, updateEvent } from '../data/actions';
import { phase } from '../data/derived';
import {
  confirmLogged,
  duplicateMessage,
  endSleepAt,
  EVENT_LABEL,
  guarded,
} from '../data/quicklog';
import { allEvents, profile } from '../data/store';
import { closeSheet, sheet, showToast } from '../data/ui';
import { COMMANDS, commandById } from '../domain/commands';
import { formatAgo, formatTime } from '../domain/time';
import {
  MEALS,
  SOCIAL_CATEGORIES,
  TRAINING_LOCATIONS,
  WEIGHT_METHODS,
  type CommandResult,
  type Meal,
  type PuppyEvent,
  type SocialCategory,
  type TrainingLocation,
  type WeightMethod,
  type WeightUnit,
} from '../domain/types';
import { round1 } from '../domain/weight';
import { Chip, Counter, NoteField, Segmented, TimePicker } from './controls';
import { LOCATION_LABEL, METHOD_LABEL, SOCIAL_LABEL } from './eventMeta';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

export function SheetHost() {
  const s = sheet.value;
  const close = useCallback(() => closeSheet(), []);
  if (!s) return null;
  switch (s.kind) {
    case 'edit': {
      const e = allEvents.value.find((x) => x.id === s.eventId);
      if (!e) return null;
      if (e.type === 'training') return <TrainingSheet existing={e} onClose={close} />;
      if (e.type === 'weight') return <WeightSheet existing={e} onClose={close} />;
      return <EditSheet event={e} onClose={close} key={e.id} />;
    }
    case 'accident':
      return <AccidentSheet onClose={close} />;
    case 'training': {
      const e = s.eventId ? allEvents.value.find((x) => x.id === s.eventId) : undefined;
      return <TrainingSheet existing={e} onClose={close} />;
    }
    case 'socialization':
      return <SocializationSheet onClose={close} />;
    case 'weight':
      return <WeightSheet onClose={close} />;
    case 'duplicate':
      return (
        <Sheet
          title={`${EVENT_LABEL[s.type]} already logged`}
          onClose={close}
          footer={
            <>
              <button class="btn" onClick={close}>
                Cancel
              </button>
              <button
                class="btn btn-primary"
                onClick={() => {
                  closeSheet();
                  s.proceed();
                }}
              >
                Log anyway
              </button>
            </>
          }
        >
          <p class="lead">{duplicateMessage(s.existing)}</p>
        </Sheet>
      );
    case 'stale_sleep':
      return <StaleSleepSheet startEvent={s.startEvent} onClose={close} />;
  }
}

function DeleteButton({ id, label }: { id: string; label: string }) {
  return (
    <button
      class="btn btn-danger"
      onClick={() => {
        softDelete(id);
        closeSheet();
        showToast({ message: `${label} deleted`, onUndo: () => restore(id) });
      }}
    >
      <Icon name="trash" size={18} /> Delete
    </button>
  );
}

/** Time, note and the small type-specific fields for any simple event. */
function EditSheet({ event, onClose }: { event: PuppyEvent; onClose: () => void }) {
  const [at, setAt] = useState(event.occurredAt);
  const [note, setNote] = useState(event.note ?? '');
  const [meal, setMeal] = useState<Meal>(event.meal ?? 'snack');
  const [kind, setKind] = useState<'pee' | 'poop'>(event.kind ?? 'pee');
  const [location, setLocation] = useState(event.location ?? '');
  const [category, setCategory] = useState<SocialCategory>(event.category ?? 'people');

  function save() {
    const patch: Partial<PuppyEvent> = { occurredAt: at, note: note.trim() || undefined };
    if (event.type === 'ate') {
      patch.meal = meal;
      if (meal === 'snack') patch.scheduledFor = null;
    }
    if (event.type === 'accident') {
      patch.kind = kind;
      patch.location = location.trim() || undefined;
    }
    if (event.type === 'socialization') patch.category = category;
    updateEvent(event.id, patch);
    onClose();
    showToast({ message: 'Saved' }, 2500);
  }

  const label = EVENT_LABEL[event.type];
  return (
    <Sheet
      title={`Edit ${label.toLowerCase()}`}
      onClose={onClose}
      footer={
        <>
          <DeleteButton id={event.id} label={label} />
          <button class="btn btn-primary" onClick={save}>
            Save
          </button>
        </>
      }
    >
      <TimePicker value={at} onChange={setAt} />
      {event.type === 'ate' && (
        <div class="field">
          <span class="field-label">Meal</span>
          <Segmented
            label="Meal"
            value={meal}
            onChange={setMeal}
            options={MEALS.map((m) => ({ value: m, label: MEAL_LABEL[m] }))}
          />
        </div>
      )}
      {event.type === 'accident' && (
        <AccidentFields
          kind={kind}
          setKind={setKind}
          location={location}
          setLocation={setLocation}
        />
      )}
      {event.type === 'socialization' && <CategoryChips value={category} onChange={setCategory} />}
      <NoteField value={note} onChange={setNote} />
    </Sheet>
  );
}

function AccidentFields(p: {
  kind: 'pee' | 'poop';
  setKind: (k: 'pee' | 'poop') => void;
  location: string;
  setLocation: (s: string) => void;
}) {
  return (
    <>
      <div class="field">
        <span class="field-label">What</span>
        <Segmented
          label="Accident type"
          value={p.kind}
          onChange={p.setKind}
          options={[
            { value: 'pee', label: 'Pee' },
            { value: 'poop', label: 'Poop' },
          ]}
        />
      </div>
      <label class="field">
        <span class="field-label">Where</span>
        <input
          class="input"
          maxLength={200}
          value={p.location}
          placeholder="e.g. living room rug"
          onInput={(e) => p.setLocation((e.currentTarget as HTMLInputElement).value)}
        />
      </label>
    </>
  );
}

function AccidentSheet({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<'pee' | 'poop'>('pee');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [at, setAt] = useState(new Date());
  return (
    <Sheet
      title="Accident"
      onClose={onClose}
      footer={
        <button
          class="btn btn-primary btn-wide"
          onClick={() => {
            onClose();
            guarded('accident', () => {
              const id = logEvent({
                type: 'accident',
                kind,
                occurredAt: at,
                location: location.trim() || undefined,
                note: note.trim() || undefined,
              });
              confirmLogged(id, 'Accident');
            });
          }}
        >
          Log accident
        </button>
      }
    >
      <AccidentFields kind={kind} setKind={setKind} location={location} setLocation={setLocation} />
      <TimePicker value={at} onChange={setAt} />
      <NoteField value={note} onChange={setNote} />
    </Sheet>
  );
}

function CategoryChips({
  value,
  onChange,
}: {
  value: SocialCategory;
  onChange: (c: SocialCategory) => void;
}) {
  return (
    <div class="field">
      <span class="field-label">Category</span>
      <div class="chip-row">
        {SOCIAL_CATEGORIES.map((c) => (
          <Chip key={c} selected={value === c} onClick={() => onChange(c)}>
            {SOCIAL_LABEL[c]}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function SocializationSheet({ onClose }: { onClose: () => void }) {
  const [category, setCategory] = useState<SocialCategory>('people');
  const [note, setNote] = useState('');
  return (
    <Sheet
      title="Socialization +1"
      onClose={onClose}
      footer={
        <button
          class="btn btn-primary btn-wide"
          onClick={() => {
            onClose();
            const id = logEvent({
              type: 'socialization',
              category,
              note: note.trim() || undefined,
            });
            confirmLogged(id, `+1 ${SOCIAL_LABEL[category]}`);
          }}
        >
          +1 {SOCIAL_LABEL[category]}
        </button>
      }
    >
      <CategoryChips value={category} onChange={setCategory} />
      <NoteField value={note} onChange={setNote} />
    </Sheet>
  );
}

function TrainingSheet({ existing, onClose }: { existing?: PuppyEvent; onClose: () => void }) {
  const [at, setAt] = useState(existing?.occurredAt ?? new Date());
  const [duration, setDuration] = useState(existing?.durationMin ?? 5);
  const [location, setLocation] = useState<TrainingLocation>(
    (existing?.location as TrainingLocation) ?? 'home',
  );
  const [results, setResults] = useState<CommandResult[]>(existing?.commands ?? []);
  const [rung, setRung] = useState<number | undefined>(existing?.ladderRung);
  const [note, setNote] = useState(existing?.note ?? '');
  const showLadder = phase.value.phase >= 3;

  const toggle = (commandId: string) =>
    setResults((rs) =>
      rs.some((r) => r.commandId === commandId)
        ? rs.filter((r) => r.commandId !== commandId)
        : [
            ...rs,
            {
              commandId,
              attempts: 0,
              successes: 0,
              ...(commandById(commandId)?.recall ? { firstCallSuccesses: 0 } : {}),
            },
          ],
    );
  const patch = (commandId: string, p: Partial<CommandResult>) =>
    setResults((rs) =>
      rs.map((r) => {
        if (r.commandId !== commandId) return r;
        const next = { ...r, ...p };
        next.successes = Math.min(next.successes, next.attempts);
        if (next.firstCallSuccesses !== undefined) {
          next.firstCallSuccesses = Math.min(next.firstCallSuccesses, next.successes);
        }
        return next;
      }),
    );

  function save() {
    const data = {
      occurredAt: at,
      durationMin: duration,
      location,
      commands: results,
      ladderRung: results.some((r) => r.commandId === 'recall') ? rung : undefined,
      note: note.trim() || undefined,
    };
    onClose();
    if (existing) {
      updateEvent(existing.id, data);
      showToast({ message: 'Session saved' }, 2500);
    } else {
      const id = logEvent({ type: 'training', ...data });
      confirmLogged(id, 'Training session');
    }
  }

  return (
    <Sheet
      title={existing ? 'Edit session' : 'Log a session'}
      onClose={onClose}
      footer={
        <>
          {existing && <DeleteButton id={existing.id} label="Session" />}
          <button class="btn btn-primary btn-wide" onClick={save}>
            {existing ? 'Save' : 'Log session'}
          </button>
        </>
      }
    >
      <div class="field">
        <span class="field-label">Commands</span>
        <div class="chip-row">
          {COMMANDS.map((c) => (
            <Chip
              key={c.id}
              selected={results.some((r) => r.commandId === c.id)}
              onClick={() => toggle(c.id)}
            >
              {c.cue}
            </Chip>
          ))}
        </div>
      </div>
      {results.length > 0 && (
        <div class="field">
          <span class="field-label">Reps (optional)</span>
          <ul class="rep-list">
            {results.map((r) => {
              const c = commandById(r.commandId);
              return (
                <li key={r.commandId} class="rep-row">
                  <span class="rep-name">{c?.cue ?? r.commandId}</span>
                  <div class="rep-counters">
                    <span class="mini-label">Tries</span>
                    <Counter
                      label={`${c?.cue} attempts`}
                      value={r.attempts}
                      onChange={(n) => patch(r.commandId, { attempts: n })}
                    />
                    <span class="mini-label">Got it</span>
                    <Counter
                      label={`${c?.cue} successes`}
                      value={r.successes}
                      max={r.attempts}
                      onChange={(n) => patch(r.commandId, { successes: n })}
                    />
                    {r.firstCallSuccesses !== undefined && (
                      <>
                        <span class="mini-label">1st call</span>
                        <Counter
                          label={`${c?.cue} first-call successes`}
                          value={r.firstCallSuccesses}
                          max={r.successes}
                          onChange={(n) => patch(r.commandId, { firstCallSuccesses: n })}
                        />
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {showLadder && results.some((r) => r.commandId === 'recall') && (
        <div class="field">
          <span class="field-label">Recall ladder rung</span>
          <Segmented
            label="Ladder rung"
            value={rung ?? 0}
            onChange={(v) => setRung(v || undefined)}
            options={[0, 1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: n ? String(n) : '–' }))}
          />
        </div>
      )}
      <div class="field">
        <span class="field-label">Where</span>
        <Segmented
          label="Location level"
          value={location}
          onChange={setLocation}
          options={TRAINING_LOCATIONS.map((l) => ({ value: l, label: LOCATION_LABEL[l] ?? l }))}
        />
      </div>
      <div class="field">
        <span class="field-label">Minutes</span>
        <div class="row-between">
          <div class="chip-row">
            {[3, 5, 10, 15].map((m) => (
              <Chip key={m} selected={duration === m} onClick={() => setDuration(m)}>
                {m}
              </Chip>
            ))}
          </div>
          <Counter label="Minutes" value={duration} max={600} onChange={setDuration} />
        </div>
      </div>
      <TimePicker value={at} onChange={setAt} />
      <NoteField value={note} onChange={setNote} />
    </Sheet>
  );
}

function WeightSheet({ existing, onClose }: { existing?: PuppyEvent; onClose: () => void }) {
  const p = profile.value;
  const [unit, setUnit] = useState<WeightUnit>(existing?.unit ?? p?.weightUnit ?? 'lb');
  const [text, setText] = useState(existing?.value !== undefined ? String(existing.value) : '');
  const [method, setMethod] = useState<WeightMethod>(existing?.method ?? 'home_scale');
  const [at, setAt] = useState(existing?.occurredAt ?? new Date());
  const [note, setNote] = useState(existing?.note ?? '');
  const value = Number.parseFloat(text.replace(',', '.'));
  const valid = Number.isFinite(value) && value > 0 && value < 300;

  function save() {
    if (!valid) return;
    const data = {
      value: round1(value),
      unit,
      method,
      occurredAt: at,
      note: note.trim() || undefined,
    };
    onClose();
    if (existing) {
      updateEvent(existing.id, data);
      showToast({ message: 'Weight saved' }, 2500);
    } else {
      const id = logEvent({ type: 'weight', ...data });
      confirmLogged(id, `${data.value} ${unit}`);
    }
  }

  return (
    <Sheet
      title={existing ? 'Edit weight' : 'Log weight'}
      onClose={onClose}
      footer={
        <>
          {existing && <DeleteButton id={existing.id} label="Weight" />}
          <button class="btn btn-primary btn-wide" disabled={!valid} onClick={save}>
            Save
          </button>
        </>
      }
    >
      <div class="weight-entry">
        <input
          class="input weight-input"
          inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]?"
          aria-label="Weight"
          placeholder="0.0"
          value={text}
          onInput={(e) => {
            const v = (e.currentTarget as HTMLInputElement).value;
            // One decimal place.
            if (/^\d{0,3}([.,]\d?)?$/.test(v)) setText(v);
            else (e.currentTarget as HTMLInputElement).value = text;
          }}
        />
        <Segmented
          label="Unit"
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'lb', label: 'lb' },
            { value: 'kg', label: 'kg' },
          ]}
        />
      </div>
      <div class="field">
        <span class="field-label">Method</span>
        <Segmented
          label="Method"
          value={method}
          onChange={setMethod}
          options={WEIGHT_METHODS.map((m) => ({ value: m, label: METHOD_LABEL[m] ?? m }))}
        />
      </div>
      <TimePicker value={at} onChange={setAt} />
      <NoteField value={note} onChange={setNote} />
    </Sheet>
  );
}

function StaleSleepSheet({ startEvent, onClose }: { startEvent: PuppyEvent; onClose: () => void }) {
  const [at, setAt] = useState(new Date());
  const isNap = startEvent.type === 'nap_start';
  const what = isNap ? 'nap' : 'night';
  return (
    <Sheet
      title={`End the ${what}?`}
      onClose={onClose}
      footer={
        <button
          class="btn btn-primary btn-wide"
          onClick={() => {
            onClose();
            endSleepAt(startEvent, at);
          }}
        >
          Woke at {formatTime(at)}
        </button>
      }
    >
      <p class="lead">
        This {what} started {formatAgo(startEvent.occurredAt, new Date())} and was never ended. When
        did he wake up?
      </p>
      <TimePicker value={at} onChange={setAt} />
    </Sheet>
  );
}
