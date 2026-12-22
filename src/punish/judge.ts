// The punish-question type, independent of any game: a counterattack is guaranteed
// when it hits no later than its limit. Titles supply the frames and limits.

export interface Candidate {
  id: string;
  name: string;
  note?: string; // which hit the frames count to, shown beside the name when it is not the first one
  frames: number; // frames until the counterattack hits
  limit: number; // latest frame at which it is still guaranteed
  priority?: number; // 0 (default) and up: how much it is preferred when picking the choices
}

export interface Verdict extends Candidate {
  punishes: boolean;
  margin: number; // limit - frames: 0 means it lands exactly on the limit
}

export function judge(candidates: readonly Candidate[]): Verdict[] {
  return candidates.map((c) => ({ ...c, punishes: c.frames <= c.limit, margin: c.limit - c.frames }));
}
