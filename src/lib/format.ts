import { TIME_ZONE, GRADE_BANDS } from "./constants";

const MONTHS = [
  "1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар",
  "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар",
];

function ubParts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = fmt.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { y: get("year"), m: get("month"), d: get("day"), hh: get("hour"), mm: get("minute") };
}

/** YYYY-MM-DD in Asia/Ulaanbaatar */
export function todayISO(date: Date = new Date()): string {
  const p = ubParts(date);
  return `${p.y}-${p.m}-${p.d}`;
}

export function isoDate(date: Date): string {
  return todayISO(date);
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00+08:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return todayISO(d);
}

/** ISO weekday (1=Mon … 7=Sun) for a YYYY-MM-DD date */
export function isoWeekday(iso: string): number {
  const day = new Date(`${iso}T12:00:00+08:00`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function formatDate(value: Date | string | null | undefined, opts?: { year?: boolean; short?: boolean }): string {
  if (!value) return "—";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00+08:00`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const p = ubParts(date);
  const month = MONTHS[Number(p.m) - 1];
  if (opts?.short) return `${Number(p.m)}/${Number(p.d)}`;
  if (opts?.year === false) return `${Number(p.d)} ${month}`;
  return `${p.y} оны ${Number(p.m)}-р сарын ${Number(p.d)}`;
}

export function formatDateShort(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00+08:00`)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const p = ubParts(date);
  return `${p.y}.${p.m}.${p.d}`;
}

export function formatTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const p = ubParts(date);
  return `${p.hh}:${p.mm}`;
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  return `${formatDateShort(value)} · ${formatTime(value)}`;
}

export function formatRelative(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const abs = Math.abs(diff);
  const future = diff < 0;
  const mins = Math.round(abs / 60000);
  if (mins < 1) return "яг одоо";
  if (mins < 60) return future ? `${mins} минутын дараа` : `${mins} минутын өмнө`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return future ? `${hours} цагийн дараа` : `${hours} цагийн өмнө`;
  const days = Math.round(hours / 24);
  if (days < 30) return future ? `${days} хоногийн дараа` : `${days} хоногийн өмнө`;
  return formatDateShort(date);
}

export function daysUntil(value: Date | string): number {
  const target = new Date(value).getTime();
  return Math.ceil((target - Date.now()) / 86400000);
}

export function formatMnt(amount: number | string | null | undefined): string {
  const n = Number(amount ?? 0);
  return `${new Intl.NumberFormat("en-US").format(Math.round(n))}₮`;
}

export function formatNumber(n: number | null | undefined): string {
  return new Intl.NumberFormat("en-US").format(Number(n ?? 0));
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  const n = Number(value ?? 0);
  return `${n.toFixed(digits)}%`;
}

export function gradeBand(percent: number) {
  return GRADE_BANDS.find((b) => percent >= b.min) ?? GRADE_BANDS[GRADE_BANDS.length - 1];
}

export function maskPhone(phone?: string | null): string {
  if (!phone) return "—";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return phone;
  return `${digits.slice(0, 2)}••••${digits.slice(-2)}`;
}

export function maskEmail(email?: string | null): string {
  if (!email) return "—";
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}

/** Date range boundaries for analytics and filters. */
export function sinceDays(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

export function startOfMonthISO(date: Date = new Date()): string {
  const p = ubParts(date);
  return `${p.y}-${p.m}-01`;
}

export function todayBounds(): { start: Date; end: Date; iso: string } {
  const iso = todayISO();
  const start = new Date(`${iso}T00:00:00+08:00`);
  const end = new Date(`${iso}T23:59:59.999+08:00`);
  return { start, end, iso };
}
