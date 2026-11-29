import { dismissToast, toast } from '../data/ui';
import { online, pendingWrites } from '../data/store';
import { Icon, type IconName } from './Icon';

export type Tab = 'today' | 'history' | 'training' | 'milestones';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'home' },
  { id: 'history', label: 'History', icon: 'list' },
  { id: 'training', label: 'Training', icon: 'target' },
  { id: 'milestones', label: 'Milestones', icon: 'flag' },
];

export function TabBar({ current }: { current: string }) {
  return (
    <nav class="tabbar" aria-label="Main">
      {TABS.map((t) => (
        <a
          key={t.id}
          href={`#/${t.id}`}
          class={`tab ${current === t.id ? 'on' : ''}`}
          aria-current={current === t.id ? 'page' : undefined}
        >
          <Icon name={t.icon} size={26} />
          <span>{t.label}</span>
        </a>
      ))}
    </nav>
  );
}

export function LargeTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header class="large-title">
      <div>
        <h1>{title}</h1>
        {subtitle && <p class="subtitle">{subtitle}</p>}
      </div>
      <div class="title-actions">
        <OfflineBadge />
        <a class="icon-btn" href="#/settings" aria-label="Settings">
          <Icon name="gear" />
        </a>
      </div>
    </header>
  );
}

export function OfflineBadge() {
  if (online.value && !pendingWrites.value) return null;
  return (
    <span class="offline-badge" role="status">
      <Icon name="cloudOff" size={16} />
      {online.value ? 'Syncing…' : 'Offline, will sync'}
    </span>
  );
}

export function ToastHost() {
  const t = toast.value;
  return (
    <div class="toast-host" aria-live="polite">
      {t && (
        <div class={`toast ${t.tone === 'error' ? 'toast-error' : ''}`} key={t.id}>
          <span class="toast-msg">{t.message}</span>
          {t.onUndo && (
            <button
              class="toast-btn"
              onClick={() => {
                const f = t.onUndo;
                dismissToast();
                f?.();
              }}
            >
              <Icon name="undo" size={18} /> Undo
            </button>
          )}
          {t.onEdit && (
            <button
              class="toast-btn"
              onClick={() => {
                const f = t.onEdit;
                dismissToast();
                f?.();
              }}
            >
              <Icon name="pencil" size={18} /> Edit
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Skeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div class="skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div class="skeleton-block" key={i} />
      ))}
    </div>
  );
}

export function Empty({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <div class="empty">
      <Icon name={icon} size={32} />
      <p class="empty-title">{title}</p>
      <p class="empty-body">{body}</p>
    </div>
  );
}
