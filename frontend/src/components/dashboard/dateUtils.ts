/** Today's date in YYYY-MM-DD format */
export function getToday(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Yesterday's date in YYYY-MM-DD format */
export function getYesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}


/** First day of current month in YYYY-MM-DD format */
export function getFirstDayOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

/** Last day of current month in YYYY-MM-DD format */
export function getLastDayOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

/** First day of last month in YYYY-MM-DD format */
export function getFirstDayOfLastMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() - 1, 1).toISOString().slice(0, 10);
}

/** Last day of last month in YYYY-MM-DD format */
export function getLastDayOfLastMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 0).toISOString().slice(0, 10);
}

/** First day of current quarter (Jan 1, Apr 1, Jul 1, Oct 1) in YYYY-MM-DD format */
export function getFirstDayOfQuarter(): string {
  const d = new Date();
  const quarterStartMonth = Math.floor(d.getMonth() / 3) * 3;
  return new Date(d.getFullYear(), quarterStartMonth, 1).toISOString().slice(0, 10);
}

/** Last day of current quarter in YYYY-MM-DD format */
export function getLastDayOfQuarter(): string {
  const d = new Date();
  const quarterEndMonth = Math.floor(d.getMonth() / 3) * 3 + 2;
  return new Date(d.getFullYear(), quarterEndMonth + 1, 0).toISOString().slice(0, 10);
}

/** First day of 12 months ago in YYYY-MM-DD format */
export function getFirstDayOfLast12Months(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() - 12, 1).toISOString().slice(0, 10);
}

export type DatePreset = "thisMonth" | "lastMonth" | "thisQuarter" | "last12Months";

/** Get { from, to } for a preset */
export function getDateRangeForPreset(preset: DatePreset): { from: string; to: string } {
  switch (preset) {
    case "thisMonth":
      return { from: getFirstDayOfMonth(), to: getToday() };
    case "lastMonth":
      return { from: getFirstDayOfLastMonth(), to: getLastDayOfLastMonth() };
    case "thisQuarter":
      return { from: getFirstDayOfQuarter(), to: getLastDayOfQuarter() };
    case "last12Months":
      return { from: getFirstDayOfLast12Months(), to: getToday() };
    default:
      return { from: getFirstDayOfMonth(), to: getToday() };
  }
}
