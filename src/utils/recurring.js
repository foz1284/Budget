import { uid } from '../store/storage.js';
import { addDays, addMonths, formatISODate, roundMoney } from './format.js';

function asISO(today) {
  return typeof today === 'string' ? today : formatISODate(today);
}

function stepFromStart(start, frequency, index) {
  if (frequency === 'weekly') return addDays(start, 7 * index);
  if (frequency === 'yearly') return addMonths(start, 12 * index);
  return addMonths(start, index);
}

function scheduleDates(item, todayISO) {
  if (!item.startDate || !(Number(item.amount) > 0)) return [];
  const end = item.endDate && item.endDate < todayISO ? item.endDate : todayISO;
  if (item.startDate > end) return [];
  const dates = [];
  for (let index = 0; index < 5000 && dates.length < 240; index += 1) {
    const date = stepFromStart(item.startDate, item.frequency, index);
    if (date > end) break;
    if (item.lastGenerated && date <= item.lastGenerated) continue;
    dates.push(date);
  }
  return dates;
}

export function nextOccurrence(item, today = new Date()) {
  const todayISO = asISO(today);
  if (!item.startDate) return null;
  for (let index = 0; index < 6000; index += 1) {
    const date = stepFromStart(item.startDate, item.frequency || 'monthly', index);
    if (item.endDate && date > item.endDate) return null;
    const afterLast = !item.lastGenerated || date > item.lastGenerated;
    if (date >= todayISO && afterLast) return date;
  }
  return null;
}

function laterDate(left, right) {
  if (!left) return right || null;
  if (!right) return left;
  return left > right ? left : right;
}

function monthBounds(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function datesInMonth(item, month) {
  if (!item.startDate || !(Number(item.amount) > 0) || !/^\d{4}-\d{2}$/.test(month || '')) return [];
  const bounds = monthBounds(month);
  const end = item.endDate && item.endDate < bounds.end ? item.endDate : bounds.end;
  if (item.startDate > end) return [];
  const dates = [];
  for (let index = 0; index < 5000 && dates.length < 8; index += 1) {
    const date = stepFromStart(item.startDate, item.frequency, index);
    if (date > end) break;
    if (date >= bounds.start) dates.push(date);
  }
  return dates;
}

function existingRecurringKeys(transactions) {
  return new Set(
    transactions
      .filter((item) => item.recurringId)
      .map((item) => `${item.recurringId}|${item.date}`),
  );
}

export function countMonthTransactions(state, month) {
  const existing = existingRecurringKeys(state.transactions);
  return state.recurring.reduce((total, item) => (
    total + datesInMonth(item, month).filter((date) => !existing.has(`${item.id}|${date}`)).length
  ), 0);
}

export function generateMonth(state, month) {
  const existing = existingRecurringKeys(state.transactions);
  const created = [];
  let changed = false;
  const recurring = state.recurring.map((item) => {
    const dates = datesInMonth(item, month);
    if (dates.length === 0) return item;
    let lastGenerated = item.lastGenerated;
    let added = false;
    for (const date of dates) {
      lastGenerated = laterDate(lastGenerated, date);
      const key = `${item.id}|${date}`;
      if (existing.has(key)) continue;
      existing.add(key);
      added = true;
      created.push({
        id: uid(),
        date,
        amount: roundMoney(item.amount),
        type: item.type,
        categoryId: item.type === 'saving' ? null : item.categoryId,
        memberId: item.memberId,
        accountId: item.type === 'income' ? null : (item.accountId || null),
        toAccountId: item.type === 'expense' ? (item.toAccountId || null) : null,
        priority: item.priority || null,
        note: item.note || '',
        recurringId: item.id,
      });
    }
    if (!added && lastGenerated === item.lastGenerated) return item;
    changed = true;
    return { ...item, lastGenerated };
  });
  if (!changed) return state;
  return {
    ...state,
    recurring,
    transactions: created.length ? [...state.transactions, ...created] : state.transactions,
  };
}

export function generateRecurring(state, today = new Date()) {
  const todayISO = asISO(today);
  const existing = new Set(
    state.transactions
      .filter((item) => item.recurringId)
      .map((item) => `${item.recurringId}|${item.date}`),
  );
  const created = [];
  let changed = false;

  const recurring = state.recurring.map((item) => {
    const dates = scheduleDates(item, todayISO);
    if (dates.length === 0) return item;
    changed = true;
    for (const date of dates) {
      const key = `${item.id}|${date}`;
      if (existing.has(key)) continue;
      existing.add(key);
      created.push({
        id: uid(),
        date,
        amount: roundMoney(item.amount),
        type: item.type,
        categoryId: item.type === 'saving' ? null : item.categoryId,
        memberId: item.memberId,
        accountId: item.type === 'income' ? null : (item.accountId || null),
        toAccountId: item.type === 'expense' ? (item.toAccountId || null) : null,
        priority: item.priority || null,
        note: item.note || '',
        recurringId: item.id,
      });
    }
    return { ...item, lastGenerated: dates[dates.length - 1] };
  });

  if (!changed) return state;
  return {
    ...state,
    recurring,
    transactions: created.length ? [...state.transactions, ...created] : state.transactions,
  };
}
