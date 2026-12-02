/** Traditional numerology calculations (interpretive, not scientifically validated). */
export function digitalRoot(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid number');
  return n === 0 ? 0 : 1 + ((n - 1) % 9);
}
export function sumDigits(text: string): number {
  return [...text].reduce((total, ch) => total + (/^[0-9]$/.test(ch) ? Number(ch) : 0), 0);
}
export function parseBirthDate(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1 || year > 9999 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { year, month, day };
}
export function birthNumbers(dateString: string) {
  const date = parseBirthDate(dateString);
  if (!date) return null;
  const birthNumber = digitalRoot(date.day);
  const lifePath = digitalRoot(sumDigits(dateString));
  const attitude = digitalRoot(sumDigits(String(date.day)) + sumDigits(String(date.month)));
  const personalYear = (year: number) => digitalRoot(sumDigits(String(date.day)) + sumDigits(String(date.month)) + sumDigits(String(year)));
  return { birthNumber, lifePath, attitude, personalYear };
}
const pythagorean: Record<string, number> = Object.fromEntries(
  [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter, i) => [letter, (i % 9) + 1])
);
export function latinNameNumbers(name: string) {
  const letters = [...name.toUpperCase()].filter(c => pythagorean[c]);
  if (!letters.length) return null;
  const vowels = new Set(['A','E','I','O','U']);
  const total = (items: string[]) => items.reduce((n, c) => n + pythagorean[c], 0);
  const consonants = letters.filter(c => !vowels.has(c));
  const vowelLetters = letters.filter(c => vowels.has(c));
  return {
    expression: digitalRoot(total(letters)),
    soulUrge: vowelLetters.length ? digitalRoot(total(vowelLetters)) : null,
    personality: consonants.length ? digitalRoot(total(consonants)) : null
  };
}
