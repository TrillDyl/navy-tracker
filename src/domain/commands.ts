export interface CommandDef {
  id: string;
  /** Exact cue label shown in the UI. */
  cue: string;
  behavior: string;
  /** Counts first-call successes (recall cues). */
  recall?: boolean;
}

export const COMMANDS: CommandDef[] = [
  { id: 'marker', cue: 'Yes', behavior: 'Marker' },
  { id: 'release', cue: 'Free', behavior: 'Release' },
  { id: 'recall', cue: 'Here', behavior: 'Recall', recall: true },
  {
    id: 'whistle_recall',
    cue: 'Whistle, 3 short blasts',
    behavior: 'Emergency recall',
    recall: true,
  },
  { id: 'sit', cue: 'Sit', behavior: 'Sit' },
  { id: 'down', cue: 'Down', behavior: 'Lie down' },
  { id: 'off', cue: 'Off', behavior: 'Off furniture or people' },
  { id: 'wait', cue: 'Wait', behavior: 'Wait (doors, car, bowl)' },
  { id: 'stay', cue: 'Stay', behavior: 'Stay' },
  { id: 'leave_it', cue: 'Leave it', behavior: 'Leave it' },
  { id: 'drop', cue: 'Drop', behavior: 'Drop' },
  { id: 'place', cue: 'Place', behavior: 'Place (mat)' },
  { id: 'lets_go', cue: "Let's go", behavior: 'Loose-leash walking' },
  { id: 'name', cue: 'Name response', behavior: 'Responds to his name' },
  { id: 'hand_touch', cue: 'Touch', behavior: 'Hand touch' },
  { id: 'collar_grab', cue: 'Collar grab', behavior: 'Handling' },
  { id: 'stand', cue: 'Stand', behavior: 'Stand' },
];

const byId = new Map(COMMANDS.map((c) => [c.id, c]));

export function commandById(id: string): CommandDef | undefined {
  return byId.get(id);
}

export function commandLabel(id: string): string {
  return byId.get(id)?.cue ?? id;
}
