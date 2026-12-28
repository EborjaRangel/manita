const MEXICO_TZ = "America/Mexico_City";

export function mexicoTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MEXICO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function addCalendarMonths(iso: string, months: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = Math.min(day, lastDay);
  return toIsoDate(new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clamped)));
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function compareIso(a: string, b: string): number {
  return a.localeCompare(b);
}

export function birthDateFromCurp(curp: string): string | null {
  const normalized = curp.trim().toUpperCase();
  if (!/^[A-Z]{4}\d{6}[HMX][A-Z0-9]{7}$/.test(normalized)) return null;
  const yy = Number(normalized.slice(4, 6));
  const mm = normalized.slice(6, 8);
  const dd = normalized.slice(8, 10);
  const century = /\d/.test(normalized[16] ?? "") ? 1900 : 2000;
  const iso = `${century + yy}-${mm}-${dd}`;
  const date = parseIsoDate(iso);
  if (Number.isNaN(date.getTime()) || toIsoDate(date) !== iso) return null;
  return iso;
}

export function isAdultBirthDate(isoDate: string, today = mexicoTodayIso()): boolean {
  const [year, month, day] = isoDate.split("-").map(Number);
  const adultIso = `${year + 18}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return compareIso(adultIso, today) <= 0;
}

export function formatMxDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

export function formatMxDateTime(value: Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: MEXICO_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(value);
}

export function weekdayMx(iso: string): string {
  const label = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    timeZone: "UTC",
  }).format(parseIsoDate(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}
