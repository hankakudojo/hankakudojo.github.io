export const ssbu = {
  id: "ssbu",
  label: "SP",
  // Puzzle #1 is this date in Japan time. Never change it after launch: every number would shift.
  start: "2026-12-22",
  // The tests fail when schedule.csv covers fewer days than this beyond today
  scheduleDaysAhead: 30,
} as const;
