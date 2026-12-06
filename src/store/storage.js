import { isISODate, roundMoney } from '../utils/format.js';
import { cleanPriority } from '../utils/priority.js';

const STORAGE_KEY = 'budget-app-v1';

export const PALETTE = [
  '#0f6e56',
  '#b4533a',
  '#1d4e89',
  '#a16207',
  '#6d28d9',
  '#0e7490',
  '#be185d',
  '#3f6212',
  '#9a3412',
  '#334155',
];

export function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function nextColor(items) {
  const used = new Set(items.map((item) => item.color));
  return PALETTE.find((color) => !used.has(color)) || PALETTE[items.length % PALETTE.length];
}

export function defaultState() {
  return {
    version: 1,
    members: [{ id: uid(), name: 'Me', color: PALETTE[0] }],
    categories: [
      { id: uid(), name: 'Salary', type: 'income', monthlyLimit: 0, color: '#0f6e56' },
      { id: uid(), name: 'Other Income', type: 'income', monthlyLimit: 0, color: '#0e7490' },
      { id: uid(), name: 'Groceries', type: 'expense', monthlyLimit: 500, color: '#a16207' },
      { id: uid(), name: 'Rent', type: 'expense', monthlyLimit: 1500, color: '#1d4e89' },
      { id: uid(), name: 'Utilities', type: 'expense', monthlyLimit: 200, color: '#6d28d9' },
      { id: uid(), name: 'Transport', type: 'expense', monthlyLimit: 150, color: '#b4533a' },
      { id: uid(), name: 'Dining', type: 'expense', monthlyLimit: 200, color: '#be185d' },
      { id: uid(), name: 'Entertainment', type: 'expense', monthlyLimit: 100, color: '#3f6212' },
    ],
    transactions: [],
    recurring: [],
    accounts: [],
    settings: { currency: 'GBP' },
  };
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function resolveCurrency(settings = {}) {
  let currency = String(settings.currency || 'GBP').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) currency = 'GBP';
  // Earlier versions saved US dollars as the default. Switch that to pounds
  // unless the currency was chosen in Settings.
  if (!settings.currencyChosen && currency === 'USD') currency = 'GBP';
  return currency;
}

export function normalizeState(data) {
  const source = data && typeof data === 'object' ? data : {};
  const currency = resolveCurrency(source.settings);
  const members = asArray(source.members)
    .map((item) => ({
      id: item?.id || uid(),
      name: String(item?.name || '').trim().slice(0, 40),
      color: item?.color || PALETTE[0],
    }))
    .filter((item) => item.name);
  const categories = asArray(source.categories)
    .map((item) => ({
      id: item?.id || uid(),
      name: String(item?.name || '').trim().slice(0, 40),
      type: item?.type === 'income' ? 'income' : 'expense',
      monthlyLimit: Math.max(0, Number(item?.monthlyLimit) || 0),
      color: item?.color || PALETTE[0],
    }))
    .filter((item) => item.name);
  const accounts = asArray(source.accounts)
    .map((item) => ({
      id: item?.id || uid(),
      name: String(item?.name || '').trim().slice(0, 40),
      color: item?.color || PALETTE[0],
      target: Math.max(0, roundMoney(item?.target || 0)),
      openingBalance: roundMoney(item?.openingBalance || 0),
    }))
    .filter((item) => item.name);
  const memberIds = new Set(members.map((item) => item.id));
  const categoryIds = new Set(categories.map((item) => item.id));
  const accountIds = new Set(accounts.map((item) => item.id));
  const link = (item) => {
    const type = item.type === 'income' || item.type === 'saving' ? item.type : 'expense';
    const accountId = type !== 'income' && accountIds.has(item.accountId) ? item.accountId : null;
    const toAccountId = type === 'expense' && accountIds.has(item.toAccountId) && item.toAccountId !== accountId
      ? item.toAccountId
      : null;
    return {
      ...item,
      type,
      memberId: memberIds.has(item.memberId) ? item.memberId : null,
      categoryId: type === 'saving' || !categoryIds.has(item.categoryId) ? null : item.categoryId,
      accountId,
      toAccountId,
      priority: cleanPriority(item.priority),
    };
  };

  return {
    version: 1,
    members,
    categories,
    transactions: asArray(source.transactions)
      .map((item) => link({
        id: item?.id || uid(),
        date: String(item?.date || ''),
        amount: Number(item?.amount) || 0,
        type: item?.type,
        categoryId: item?.categoryId || null,
        memberId: item?.memberId || null,
        accountId: item?.accountId || null,
        toAccountId: item?.toAccountId || null,
        priority: item?.priority || null,
        note: String(item?.note || '').slice(0, 200),
        recurringId: item?.recurringId || null,
      }))
      .filter((item) => isISODate(item.date) && item.amount > 0),
    accounts,
    recurring: asArray(source.recurring)
      .map((item) => link({
        id: item?.id || uid(),
        amount: Number(item?.amount) || 0,
        type: item?.type,
        categoryId: item?.categoryId || null,
        memberId: item?.memberId || null,
        accountId: item?.accountId || null,
        toAccountId: item?.toAccountId || null,
        priority: item?.priority || null,
        note: String(item?.note || '').slice(0, 200),
        frequency: ['weekly', 'monthly', 'yearly'].includes(item?.frequency) ? item.frequency : 'monthly',
        startDate: String(item?.startDate || ''),
        endDate: isISODate(item?.endDate) ? item.endDate : null,
        lastGenerated: isISODate(item?.lastGenerated) ? item.lastGenerated : null,
      }))
      .filter((item) => isISODate(item.startDate) && item.amount > 0),
    settings: {
      currency,
      currencyChosen: Boolean(source.settings?.currencyChosen),
    },
  };
}

export function loadState() {
  try {
    if (typeof localStorage === 'undefined') return defaultState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota or private-mode failures leave the session working in memory.
  }
}
