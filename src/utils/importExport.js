import Papa from 'papaparse';
import { nextColor, normalizeState, uid } from '../store/storage.js';
import { isISODate, roundMoney, todayISO } from './format.js';
import { cleanPriority, priorityLabel } from './priority.js';

const CSV_COLUMNS = ['date', 'type', 'amount', 'category', 'member', 'account', 'payTo', 'priority', 'note'];

export function snapshotState(state) {
  return {
    version: state.version || 1,
    members: state.members,
    categories: state.categories,
    transactions: state.transactions,
    recurring: state.recurring,
    accounts: state.accounts,
    settings: state.settings,
  };
}

export function stateToJson(state) {
  return JSON.stringify(snapshotState(state), null, 2);
}

export function parseStateJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('That file is not a budget backup.');
  }
  const known = ['members', 'categories', 'transactions', 'recurring', 'accounts', 'settings'];
  if (!known.some((key) => key in data)) {
    throw new Error('That file is not a budget backup.');
  }
  return normalizeState(data);
}

export function transactionsToCsv(state) {
  const rows = [...state.transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((item) => ({
      date: item.date,
      type: item.type,
      amount: item.amount,
      category: state.categories.find((category) => category.id === item.categoryId)?.name || '',
      member: state.members.find((member) => member.id === item.memberId)?.name || '',
      account: state.accounts.find((account) => account.id === item.accountId)?.name || '',
      payTo: state.accounts.find((account) => account.id === item.toAccountId)?.name || '',
      priority: item.priority ? priorityLabel(item.priority) : '',
      note: item.note || '',
    }));
  return Papa.unparse(rows, { columns: CSV_COLUMNS });
}

function normalizeDate(value) {
  const raw = String(value || '').trim();
  if (isISODate(raw)) return raw;
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const iso = `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`;
  return isISODate(iso) ? iso : null;
}

function findOrCreate(list, name, extra) {
  const existing = list.find((item) => {
    const sameName = item.name.toLowerCase() === name.toLowerCase();
    return extra.type ? sameName && item.type === extra.type : sameName;
  });
  if (existing) return { list, id: existing.id };
  const created = { id: uid(), name, color: nextColor(list), ...extra };
  return { list: [...list, created], id: created.id };
}

export function importCsv(state, text) {
  const parsed = Papa.parse(String(text || ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim().toLowerCase(),
  });
  const fields = (parsed.meta.fields || []).map((field) => field.trim().toLowerCase());
  if (!fields.includes('date') || !fields.includes('amount')) {
    throw new Error('CSV must include date and amount columns.');
  }

  let categories = [...state.categories];
  let members = [...state.members];
  let accounts = [...state.accounts];
  const transactions = [...state.transactions];
  let imported = 0;
  let skipped = 0;

  for (const row of parsed.data) {
    const date = normalizeDate(row.date);
    const amount = roundMoney(row.amount);
    const type = String(row.type || 'expense').trim().toLowerCase();
    const accountName = String(row.account || '').trim();
    const payToName = String(row.payto || '').trim();
    if (!date || !(amount > 0) || !['income', 'expense', 'saving'].includes(type)) {
      skipped += 1;
      continue;
    }
    if (type === 'saving' && !accountName) {
      skipped += 1;
      continue;
    }

    const categoryName = String(row.category || '').trim();
    const memberName = String(row.member || '').trim();
    let categoryId = null;
    let memberId = null;
    let accountId = null;
    let toAccountId = null;
    if (type !== 'saving' && categoryName) {
      const found = findOrCreate(categories, categoryName, { type, monthlyLimit: 0 });
      categories = found.list;
      categoryId = found.id;
    }
    if (memberName) {
      const found = findOrCreate(members, memberName, {});
      members = found.list;
      memberId = found.id;
    }
    if (type !== 'income' && accountName) {
      const found = findOrCreate(accounts, accountName, { target: 0, openingBalance: 0 });
      accounts = found.list;
      accountId = found.id;
    }
    if (type === 'expense' && payToName) {
      const found = findOrCreate(accounts, payToName, { target: 0, openingBalance: 0 });
      accounts = found.list;
      toAccountId = found.id === accountId ? null : found.id;
    }

    transactions.push({
      id: uid(),
      date,
      amount,
      type,
      categoryId,
      memberId,
      accountId,
      toAccountId,
      priority: cleanPriority(row.priority),
      note: String(row.note || '').trim().slice(0, 200),
      recurringId: null,
    });
    imported += 1;
  }

  if (imported === 0) {
    throw new Error('No valid rows found in that CSV.');
  }

  return {
    state: { ...state, categories, members, accounts, transactions },
    imported,
    skipped,
  };
}

export function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportFilename(extension) {
  return `household-budget-${todayISO()}.${extension}`;
}
