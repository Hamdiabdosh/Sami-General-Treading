import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Ethiopian Birr currency symbol */
export const CURRENCY_SYMBOL = "Br";

/** Format a number as Birr currency (e.g. "Br 1,234.56") */
export function formatBirr(value: number | string, decimals = 2): string {
  const num = typeof value === "string" ? parseFloat(value) || 0 : value;
  return `${CURRENCY_SYMBOL} ${num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}
