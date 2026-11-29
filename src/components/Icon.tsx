/** Simple stroke icons on a 24×24 grid. Decorative unless given a label. */
const PATHS = {
  droplet: 'M12 3.5c3 4 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 3-6.5 6-10.5Z',
  poop: 'M8 9.5c0-2 1.6-3.2 3.3-3.2.2-1.2 1-2 1.9-2.3-.1 1 .5 1.8 1.4 2.2 1.4.6 2.2 1.7 2.1 3.2 1.6.4 2.8 1.8 2.8 3.5 0 .4 0 .7-.2 1 1.2.6 1.9 1.7 1.9 3.1 0 2-1.7 3.5-3.8 3.5H6.6c-2.1 0-3.8-1.5-3.8-3.5 0-1.4.8-2.6 2-3.1-.1-.3-.2-.6-.2-1 0-1.9 1.5-3.4 3.4-3.4Z',
  alert: 'M12 4 21 19.5H3L12 4Zm0 5.5v4.5m0 2.7v.1',
  bowl: 'M3.5 11h17a8.5 8.5 0 0 1-17 0Zm4-2.5c.8-1.5 2.5-2.5 4.5-2.5s3.7 1 4.5 2.5M8 20h8',
  cup: 'M6 4h12l-1.5 15.2a1.5 1.5 0 0 1-1.5 1.3H9a1.5 1.5 0 0 1-1.5-1.3L6 4Zm.6 5.5h10.8',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  bed: 'M3 18V7m0 7h18v4M21 14v-2.5a3 3 0 0 0-3-3h-7v5.5M6.5 11.5a1.5 1.5 0 1 0 0-.1',
  target:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  users:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6m1-15.8a3.5 3.5 0 0 1 0 6.6M18 14.3c1.8.8 3 2.6 3 4.7',
  scale:
    'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm3.5 5.5a5 5 0 0 1 7 0L13 12',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm7.4 4.5.1-1.5-.1-1.5 2-1.6-2-3.4-2.4 1a7 7 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7 7 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6-.1 1.5.1 1.5-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7 7 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6Z',
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  whistle: 'M3 12a5 5 0 0 0 9.6 2H20a1 1 0 0 0 1-1V9H8a5 5 0 0 0-5 3Zm5-3V6m3 3V5',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4Zm9.5-13.5 4 4',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  chevronLeft: 'm15 5-7 7 7 7',
  chevronRight: 'm9 5 7 7-7 7',
  cloudOff: 'm3 3 18 18M8.5 6.4A6 6 0 0 1 17.7 10 4 4 0 0 1 20 17.3M17 19H7a5 5 0 0 1-1.8-9.7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4.5V12l3 2',
  sparkle:
    'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm6.5 11.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z',
  trendUp: 'm4 16 5-5 4 4 7-7m0 0h-5m5 0v5',
  trendDown: 'm4 8 5 5 4-4 7 7m0 0h-5m5 0v-5',
  trendFlat: 'M4 12h16m0 0-4-4m4 4-4 4',
  paw: 'M12 13c-3 0-5.5 2.8-5.5 5 0 1.3 1 2 2.2 2 1.2 0 2-.6 3.3-.6s2.1.6 3.3.6c1.2 0 2.2-.7 2.2-2 0-2.2-2.5-5-5.5-5ZM7 10.5a2 2.5 0 1 0 0-.1m10 .1a2 2.5 0 1 0 0-.1M10 6.5a2 2.5 0 1 0 0-.1m4 .1a2 2.5 0 1 0 0-.1',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 24,
  label,
  class: cls,
}: {
  name: IconName;
  size?: number;
  label?: string;
  class?: string;
}) {
  return (
    <svg
      class={`icon ${cls ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
