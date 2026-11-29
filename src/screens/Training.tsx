import { LargeTitle } from '../components/Chrome';
import { Chip } from '../components/controls';
import { LOCATION_LABEL, SOCIAL_LABEL } from '../components/eventMeta';
import { Icon } from '../components/Icon';
import { logEvent } from '../data/actions';
import { ageDays, phase } from '../data/derived';
import { confirmLogged } from '../data/quicklog';
import { events, milestones, now, profile } from '../data/store';
import { openSheet } from '../data/ui';
import { dateAtAge } from '../domain/age';
import { COMMANDS } from '../domain/commands';
import { LADDER_REQUIRED, LADDER_WINDOW } from '../domain/constants';
import { formatAgo, formatShortDate } from '../domain/time';
import {
  commandStats,
  currentRung,
  ladderProgress,
  socializationProgress,
} from '../domain/training';
import { SOCIAL_CATEGORIES } from '../domain/types';

export function Training() {
  return (
    <>
      <LargeTitle title="Training" subtitle={`${phase.value.name} · ${phase.value.focus}`} />
      <main class="screen">
        <button
          class="btn btn-primary btn-wide btn-big"
          onClick={() => openSheet({ kind: 'training' })}
        >
          <Icon name="target" /> Log a session
        </button>
        <Socialization />
        {phase.value.phase >= 3 && <RecallLadder />}
        <CommandList />
      </main>
    </>
  );
}

function Ring({ value, goal }: { value: number; goal: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, value / goal);
  return (
    <svg
      width="84"
      height="84"
      viewBox="0 0 84 84"
      role="img"
      aria-label={`${value} of ${goal} socialization experiences`}
      class="ring"
    >
      <circle cx="42" cy="42" r={r} class="ring-track" />
      <circle
        cx="42"
        cy="42"
        r={r}
        class="ring-fill"
        stroke-dasharray={`${c * frac} ${c}`}
        transform="rotate(-90 42 42)"
      />
      <text x="42" y="47" text-anchor="middle" class="ring-text">
        {value}
      </text>
    </svg>
  );
}

function Socialization() {
  const prog = socializationProgress(events.value, ageDays.value);
  const p = profile.value;
  const deadline = p ? dateAtAge(p.birthDate, prog.deadlineAgeDays) : null;
  const plusOne = (category: (typeof SOCIAL_CATEGORIES)[number]) => {
    const id = logEvent({ type: 'socialization', category });
    confirmLogged(id, `+1 ${SOCIAL_LABEL[category]}`);
  };
  return (
    <section class="card" aria-labelledby="social-h">
      <div class="social-top">
        <Ring value={prog.count} goal={prog.goal} />
        <div>
          <h2 id="social-h" class="card-title">
            Socialization
          </h2>
          <p class="muted">
            {prog.count} of {prog.goal} by 16 weeks
            {deadline && ` (${formatShortDate(deadline)})`}
            {' · '}
            {prog.daysLeft > 0 ? `${prog.daysLeft} days left` : 'target date passed'}
          </p>
        </div>
      </div>
      <p class="field-label">Tap a category for +1</p>
      <div class="chip-row">
        {SOCIAL_CATEGORIES.map((c) => (
          <Chip key={c} onClick={() => plusOne(c)} tone="social">
            +1 {SOCIAL_LABEL[c]}
          </Chip>
        ))}
      </div>
      <button
        class="btn btn-ghost small-action"
        onClick={() => openSheet({ kind: 'socialization' })}
      >
        Add with a note
      </button>
    </section>
  );
}

function RecallLadder() {
  const rung = currentRung(milestones.value);
  const prog = ladderProgress(events.value, rung);
  const rungDoc = milestones.value
    .filter((m) => m.kind === 'rung')
    .sort((a, b) => a.order - b.order)[rung - 1];
  return (
    <section class="card" aria-labelledby="ladder-h">
      <h2 id="ladder-h" class="card-title">
        Recall ladder · rung {rung}
      </h2>
      {rungDoc && <p>{rungDoc.title}</p>}
      <p class="ladder-tally">
        <strong>
          {prog.firstCall}/{prog.calls}
        </strong>{' '}
        first-call recalls (goal {LADDER_REQUIRED} of {LADDER_WINDOW})
      </p>
      {prog.readyToMoveUp && (
        <p class="hint">Ready to move up a rung. Mark this rung done in Milestones.</p>
      )}
      {prog.lastSessionMissed && (
        <p class="hint hint-warn">
          The last session had a miss. The rule: any miss means going back a rung.
        </p>
      )}
      <p class="muted small">
        Move up only after about {LADDER_REQUIRED} of {LADDER_WINDOW} first-call recalls at this
        rung. Tag recall sessions with the rung when you log them.
      </p>
    </section>
  );
}

function CommandList() {
  const evs = events.value;
  const n = now.value;
  const stats = COMMANDS.map((c) => ({ c, s: commandStats(evs, c.id) }));
  const practiced = stats.filter((x) => x.s.sessions > 0);
  const notYet = stats.filter((x) => x.s.sessions === 0);
  return (
    <section aria-labelledby="cmd-h">
      <h2 id="cmd-h" class="section-title">
        Commands
      </h2>
      {practiced.length === 0 && (
        <p class="muted">Log a session to see success rates, trends and mastery here.</p>
      )}
      <ul class="cmd-list">
        {practiced.map(({ c, s }) => (
          <li class="card cmd-card" key={c.id}>
            <div class="cmd-top">
              <span class="cmd-cue">“{c.cue}”</span>
              <span class="cmd-rate">
                {s.recentRate === null ? '—' : `${Math.round(s.recentRate * 100)}%`}
                {s.trend && (
                  <Icon
                    name={
                      s.trend === 'up' ? 'trendUp' : s.trend === 'down' ? 'trendDown' : 'trendFlat'
                    }
                    size={18}
                    label={`Trend ${s.trend}`}
                  />
                )}
              </span>
            </div>
            <p class="muted small">
              {c.behavior} · practiced {s.lastPracticed ? formatAgo(s.lastPracticed, n) : 'never'} ·{' '}
              {s.sessions} session{s.sessions === 1 ? '' : 's'}
            </p>
            {s.masteredLocations.length > 0 && (
              <p class="small">
                Mastered: {s.masteredLocations.map((l) => LOCATION_LABEL[l]).join(', ')}
              </p>
            )}
            {s.readyToMarkDone && (
              <p class="hint">Ready to mark done? 80%+ over 3 sessions in 2+ places.</p>
            )}
          </li>
        ))}
      </ul>
      {notYet.length > 0 && (
        <p class="muted small">Not practiced yet: {notYet.map((x) => x.c.cue).join(', ')}</p>
      )}
    </section>
  );
}
