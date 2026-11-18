import "server-only";

const COUNTRY_CODE = "91"; // India

/** Normalises user input into digits-only E.164 (no "+"). Returns null if invalid. */
export function normalizeMobile(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  if (/^\d{10}$/.test(digits)) return `${COUNTRY_CODE}${digits}`;
  if (/^0\d{10}$/.test(digits)) return `${COUNTRY_CODE}${digits.slice(1)}`;
  if (/^\d{11,15}$/.test(digits)) return digits;
  return null;
}
