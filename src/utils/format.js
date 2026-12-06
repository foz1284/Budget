export function roundMoney(value) {
  const numeric = typeof value === 'number' ? value : Number(String(value ?? '').replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(numeric)) return 0;
  return Math.round((numeric + Number.EPSILON) * 100) / 100;
}

export function isISODate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function formatMoney(amount, currency = 'GBP') {
  const value = Number.isFinite(amount) ? amount : 0;
  const format = (code) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: code }).format(value);
  try {
    return format(currency);
  } catch {
    return format('GBP');
  }
}

export function formatSigned(amount, type, currency) {
  const formatted = formatMoney(Math.abs(amount), currency);
  if (type === 'income') return `+${formatted}`;
  if (type === 'saving') return formatted;
  return `−${formatted}`;
}

export function typeLabel(type) {
  if (type === 'income') return 'Income';
  if (type === 'saving') return 'Savings';
  return 'Expenses';
}

export function formatISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO() {
  return formatISODate(new Date());
}

export function parseISODate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parseISODate(iso));
}

export function currentMonth() {
  return todayISO().slice(0, 7);
}

export function monthLabel(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(year, monthNumber - 1, 1));
}

export function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split('-').map(Number);
  return formatISODate(new Date(year, monthNumber - 1 + delta, 1)).slice(0, 7);
}

export function addDays(iso, count) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + count);
  return formatISODate(date);
}

// Keep the original day of the month. A short month clamps (Jan 31 -> Feb 28) instead of drifting later months.
export function addMonths(iso, count) {
  const [year, month, day] = iso.split('-').map(Number);
  const monthIndex = month - 1 + count;
  const nextYear = year + Math.floor(monthIndex / 12);
  const nextMonth = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(nextYear, nextMonth + 1, 0).getDate();
  return formatISODate(new Date(nextYear, nextMonth, Math.min(day, lastDay)));
}

export function byName(a, b) {
  return a.name.localeCompare(b.name);
}
