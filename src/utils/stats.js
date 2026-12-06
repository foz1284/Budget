import { roundMoney } from './format.js';

export function sumAmounts(items) {
  return roundMoney(items.reduce((total, item) => total + Number(item.amount || 0), 0));
}

export function monthTransactions(transactions, month) {
  return transactions.filter((item) => item.date.startsWith(month));
}

export function monthTotals(transactions, month) {
  const items = month ? monthTransactions(transactions, month) : transactions;
  const income = sumAmounts(items.filter((item) => item.type === 'income'));
  const cashExpense = sumAmounts(items.filter((item) => item.type === 'expense' && !item.accountId));
  const fromFunds = sumAmounts(items.filter((item) => item.type === 'expense' && item.accountId));
  const saved = sumAmounts(items.filter((item) => item.type === 'saving'));
  const toFunds = sumAmounts(items.filter((item) => item.type === 'expense' && item.toAccountId));
  const expense = roundMoney(cashExpense + fromFunds);
  return {
    income,
    expense,
    fromFunds,
    toFunds,
    saved,
    balance: roundMoney(income - expense),
    left: roundMoney(income - cashExpense - saved),
  };
}

export function accountBalance(account, transactions) {
  const saved = sumAmounts(transactions.filter((item) => item.type === 'saving' && item.accountId === account.id));
  const deposited = sumAmounts(transactions.filter((item) => item.type === 'expense' && item.toAccountId === account.id));
  const spent = sumAmounts(transactions.filter((item) => item.type === 'expense' && item.accountId === account.id));
  return roundMoney((Number(account.openingBalance) || 0) + saved + deposited - spent);
}

export function netBalance(accounts, transactions) {
  return roundMoney(accounts.reduce((total, account) => total + accountBalance(account, transactions), 0));
}

export function totalsByKey(transactions, key) {
  const map = new Map();
  for (const item of transactions) {
    const id = item[key] || null;
    map.set(id, roundMoney((map.get(id) || 0) + Number(item.amount || 0)));
  }
  return map;
}

export function nameById(items, id, fallback) {
  return items.find((item) => item.id === id)?.name || fallback;
}
