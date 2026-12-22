// Puzzle numbers: #1 on the start date, and the puzzle changes at 0:00 Japan time (UTC+9, no DST).

const DAY_MS = 86_400_000;
const JST_OFFSET_MS = 9 * 3_600_000;

function startDay(start: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(start);
  if (!m) throw new Error(`start must be YYYY-MM-DD: ${start}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
}

// Days since 1970-01-01 in Japan time
function jstDay(now: Date): number {
  return Math.floor((now.getTime() + JST_OFFSET_MS) / DAY_MS);
}

// 1 on the start date, 0 or less before it
export function puzzleNumber(now: Date, start: string): number {
  return jstDay(now) - startDay(start) + 1;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

// The Japan-time date of puzzle n: 12月24日（木）
export function puzzleDate(n: number, start: string): { month: number; day: number; weekday: string } {
  const d = new Date((startDay(start) + n - 1) * DAY_MS);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: WEEKDAYS[d.getUTCDay()] ?? "" };
}

export function msUntilNextPuzzle(now: Date): number {
  return (jstDay(now) + 1) * DAY_MS - JST_OFFSET_MS - now.getTime();
}
