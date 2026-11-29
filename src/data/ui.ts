import { signal } from '@preact/signals';
import { UNDO_MS } from '../domain/constants';
import type { EventType, PuppyEvent } from '../domain/types';

export interface Toast {
  id: number;
  message: string;
  tone?: 'default' | 'error';
  onUndo?: () => void;
  onEdit?: () => void;
}

export const toast = signal<Toast | null>(null);
let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(t: Omit<Toast, 'id'>, ms = UNDO_MS) {
  clearTimeout(toastTimer);
  const id = ++toastSeq;
  toast.value = { ...t, id };
  toastTimer = setTimeout(() => {
    if (toast.value?.id === id) toast.value = null;
  }, ms);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  toast.value = null;
}

/** The one open bottom sheet. Sheets never stack: opening one replaces the last. */
export type SheetState =
  | { kind: 'edit'; eventId: string }
  | { kind: 'accident' }
  | { kind: 'training'; eventId?: string }
  | { kind: 'socialization' }
  | { kind: 'weight'; eventId?: string }
  | { kind: 'duplicate'; type: EventType; existing: PuppyEvent; proceed: () => void }
  | { kind: 'stale_sleep'; startEvent: PuppyEvent }
  | null;

export const sheet = signal<SheetState>(null);

export function openSheet(s: Exclude<SheetState, null>) {
  sheet.value = s;
}

export function closeSheet() {
  sheet.value = null;
}
