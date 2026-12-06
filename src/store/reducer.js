import { isISODate, roundMoney } from '../utils/format.js';
import { cleanPriority } from '../utils/priority.js';
import { generateMonth } from '../utils/recurring.js';
import { defaultState, normalizeState, uid } from './storage.js';

function cleanType(type) {
  if (type === 'income' || type === 'saving') return type;
  return 'expense';
}

function knownAccount(state, accountId) {
  if (!accountId) return null;
  return state.accounts.some((item) => item.id === accountId) ? accountId : null;
}

function paidToAccount(state, type, accountId, toAccountId) {
  if (type !== 'expense') return null;
  const id = knownAccount(state, toAccountId);
  if (!id || id === accountId) return null;
  return id;
}

function cleanTransaction(state, payload, id, existing) {
  const type = cleanType(payload.type);
  const accountId = type === 'income' ? null : knownAccount(state, payload.accountId);
  return {
    id,
    date: payload.date,
    amount: roundMoney(payload.amount),
    type,
    categoryId: type === 'saving' ? null : (payload.categoryId || null),
    memberId: payload.memberId || null,
    accountId,
    toAccountId: paidToAccount(state, type, accountId, payload.toAccountId),
    priority: cleanPriority(payload.priority),
    note: String(payload.note || '').trim().slice(0, 200),
    recurringId: existing?.recurringId || payload.recurringId || null,
  };
}

function cleanCategory(payload, id) {
  return {
    id,
    name: String(payload.name || '').trim().slice(0, 40),
    type: cleanType(payload.type),
    monthlyLimit: Math.max(0, roundMoney(payload.monthlyLimit || 0)),
    color: payload.color || '#0f6e56',
  };
}

function cleanMember(payload, id) {
  return {
    id,
    name: String(payload.name || '').trim().slice(0, 40),
    color: payload.color || '#0f6e56',
  };
}

function cleanAccount(payload, id) {
  return {
    id,
    name: String(payload.name || '').trim().slice(0, 40),
    color: payload.color || '#0f6e56',
    target: Math.max(0, roundMoney(payload.target || 0)),
    openingBalance: roundMoney(payload.openingBalance || 0),
  };
}

function cleanRecurring(state, payload, id, existing) {
  const frequency = ['weekly', 'monthly', 'yearly'].includes(payload.frequency)
    ? payload.frequency
    : 'monthly';
  const type = cleanType(payload.type);
  return {
    id,
    amount: roundMoney(payload.amount),
    type,
    categoryId: type === 'saving' ? null : (payload.categoryId || null),
    memberId: payload.memberId || null,
    accountId: type === 'income' ? null : knownAccount(state, payload.accountId),
    toAccountId: paidToAccount(
      state,
      type,
      type === 'income' ? null : knownAccount(state, payload.accountId),
      payload.toAccountId,
    ),
    priority: cleanPriority(payload.priority),
    note: String(payload.note || '').trim().slice(0, 200),
    frequency,
    startDate: payload.startDate,
    endDate: isISODate(payload.endDate) ? payload.endDate : null,
    lastGenerated: existing?.lastGenerated ?? (isISODate(payload.lastGenerated) ? payload.lastGenerated : null),
  };
}

export function reducer(state, action) {
  switch (action.type) {
    case 'ADD_MEMBER': {
      const member = cleanMember(action.payload, uid());
      if (!member.name) return state;
      return { ...state, members: [...state.members, member] };
    }
    case 'UPDATE_MEMBER': {
      const member = cleanMember(action.payload, action.payload.id);
      if (!member.name || !state.members.some((item) => item.id === member.id)) return state;
      return {
        ...state,
        members: state.members.map((item) => (item.id === member.id ? member : item)),
      };
    }
    case 'DELETE_MEMBER': {
      const { id } = action.payload;
      const members = state.members.filter((item) => item.id !== id);
      const fallback = members[0]?.id ?? null;
      const reassign = (item) => (item.memberId === id ? { ...item, memberId: fallback } : item);
      return {
        ...state,
        members,
        transactions: state.transactions.map(reassign),
        recurring: state.recurring.map(reassign),
      };
    }
    case 'ADD_CATEGORY': {
      const category = cleanCategory(action.payload, uid());
      if (!category.name) return state;
      return { ...state, categories: [...state.categories, category] };
    }
    case 'UPDATE_CATEGORY': {
      const category = cleanCategory(action.payload, action.payload.id);
      if (!category.name || !state.categories.some((item) => item.id === category.id)) return state;
      return {
        ...state,
        categories: state.categories.map((item) => (item.id === category.id ? category : item)),
      };
    }
    case 'DELETE_CATEGORY': {
      const { id } = action.payload;
      const clear = (item) => (item.categoryId === id ? { ...item, categoryId: null } : item);
      return {
        ...state,
        categories: state.categories.filter((item) => item.id !== id),
        transactions: state.transactions.map(clear),
        recurring: state.recurring.map(clear),
      };
    }
    case 'ADD_ACCOUNT': {
      const account = cleanAccount(action.payload, uid());
      if (!account.name) return state;
      return { ...state, accounts: [...state.accounts, account] };
    }
    case 'UPDATE_ACCOUNT': {
      const account = cleanAccount(action.payload, action.payload.id);
      if (!account.name || !state.accounts.some((item) => item.id === account.id)) return state;
      return {
        ...state,
        accounts: state.accounts.map((item) => (item.id === account.id ? account : item)),
      };
    }
    case 'DELETE_ACCOUNT': {
      const { id } = action.payload;
      const clear = (item) => {
        if (item.accountId !== id && item.toAccountId !== id) return item;
        return {
          ...item,
          accountId: item.accountId === id ? null : item.accountId,
          toAccountId: item.toAccountId === id ? null : item.toAccountId,
        };
      };
      return {
        ...state,
        accounts: state.accounts.filter((item) => item.id !== id),
        transactions: state.transactions.map(clear),
        recurring: state.recurring.map(clear),
      };
    }
    case 'ADD_TRANSACTION': {
      const transaction = cleanTransaction(state, action.payload, uid());
      if (!isISODate(transaction.date) || !(transaction.amount > 0)) return state;
      if (transaction.type === 'saving' && !transaction.accountId) return state;
      return { ...state, transactions: [...state.transactions, transaction] };
    }
    case 'UPDATE_TRANSACTION': {
      const existing = state.transactions.find((item) => item.id === action.payload.id);
      if (!existing) return state;
      const transaction = cleanTransaction(state, action.payload, existing.id, existing);
      if (!isISODate(transaction.date) || !(transaction.amount > 0)) return state;
      if (transaction.type === 'saving' && !transaction.accountId) return state;
      return {
        ...state,
        transactions: state.transactions.map((item) => (item.id === transaction.id ? transaction : item)),
      };
    }
    case 'DELETE_TRANSACTION':
      return {
        ...state,
        transactions: state.transactions.filter((item) => item.id !== action.payload.id),
      };
    case 'DELETE_ALL_TRANSACTIONS':
      if (state.transactions.length === 0) return state;
      return { ...state, transactions: [] };
    case 'ADD_RECURRING': {
      const item = cleanRecurring(state, action.payload, uid());
      if (!isISODate(item.startDate) || !(item.amount > 0)) return state;
      if (item.endDate && item.endDate < item.startDate) return state;
      if (item.type === 'saving' && !item.accountId) return state;
      return { ...state, recurring: [...state.recurring, item] };
    }
    case 'UPDATE_RECURRING': {
      const existing = state.recurring.find((item) => item.id === action.payload.id);
      if (!existing) return state;
      const item = cleanRecurring(state, action.payload, existing.id, existing);
      if (!isISODate(item.startDate) || !(item.amount > 0)) return state;
      if (item.endDate && item.endDate < item.startDate) return state;
      if (item.type === 'saving' && !item.accountId) return state;
      return {
        ...state,
        recurring: state.recurring.map((current) => (current.id === item.id ? item : current)),
      };
    }
    case 'GENERATE_MONTH':
      return generateMonth(state, action.payload.month);
    case 'DELETE_RECURRING':
      return {
        ...state,
        recurring: state.recurring.filter((item) => item.id !== action.payload.id),
      };
    case 'SET_CURRENCY': {
      const currency = String(action.payload.currency || '').toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) return state;
      return { ...state, settings: { currency, currencyChosen: true } };
    }
    case 'REPLACE_STATE':
      return normalizeState(action.payload);
    case 'RESET':
      return defaultState();
    default:
      return state;
  }
}
