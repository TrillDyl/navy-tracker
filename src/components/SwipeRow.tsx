import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Icon } from './Icon';

const REVEAL = 88;

/** Row that reveals a Delete action on a left swipe; a tap opens it. */
export function SwipeRow({
  children,
  onTap,
  onDelete,
  label,
}: {
  children: ComponentChildren;
  onTap: () => void;
  onDelete: () => void;
  label: string;
}) {
  const [x, setX] = useState(0);
  const start = useRef<{ x: number; y: number; base: number; swiping: boolean } | null>(null);
  const moved = useRef(false);

  return (
    <li class="swipe-row">
      <button
        class="swipe-delete"
        onClick={onDelete}
        tabIndex={x < 0 ? 0 : -1}
        aria-hidden={x < 0 ? undefined : true}
      >
        <Icon name="trash" size={20} />
        Delete
      </button>
      <button
        class="swipe-content"
        style={{ transform: `translateX(${x}px)` }}
        aria-label={`${label}. Tap to edit.`}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY, base: x, swiping: false };
          moved.current = false;
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (!s.swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
            s.swiping = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }
          if (s.swiping) {
            moved.current = true;
            setX(Math.max(-REVEAL - 20, Math.min(0, s.base + dx)));
          }
        }}
        onPointerUp={() => {
          if (start.current?.swiping) setX((v) => (v < -REVEAL / 2 ? -REVEAL : 0));
          start.current = null;
        }}
        onPointerCancel={() => {
          start.current = null;
          setX(0);
        }}
        onClick={() => {
          if (moved.current) return;
          if (x < 0) setX(0);
          else onTap();
        }}
      >
        {children}
      </button>
    </li>
  );
}
