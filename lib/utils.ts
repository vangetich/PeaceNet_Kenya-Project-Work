import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * Deterministic number formatting with comma thousands separators.
 * Produces identical strings on Node.js SSR and every client browser locale.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const [intPart, decPart] = String(value).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

/**
 * Deterministic Kenya East Africa Time (EAT, UTC+3) timestamp formatter.
 * Uses pure UTC arithmetic so SSR and CSR render identical text regardless
 * of host timezone or browser ICU locale.
 */
export function formatEastAfricaTime(isoDate: string): string {
  const ms = Date.parse(isoDate);
  if (Number.isNaN(ms)) return isoDate;
  const eat = new Date(ms + 3 * 60 * 60 * 1000);
  const day = eat.getUTCDate();
  const month = MONTHS_SHORT[eat.getUTCMonth()];
  const hours = String(eat.getUTCHours()).padStart(2, '0');
  const minutes = String(eat.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month}, ${hours}:${minutes} EAT`;
}

