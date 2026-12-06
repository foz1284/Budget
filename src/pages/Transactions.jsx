import { useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import TransactionForm from '../components/TransactionForm.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { byName, currentMonth, formatDate, formatSigned, monthLabel, typeLabel } from '../utils/format.js';
import { groupItems, inAmountRange, parseSort, sortBy, textIncludes } from '../utils/listing.js';
import { PRIORITIES, priorityLabel, priorityRank } from '../utils/priority.js';
import { monthTotals, nameById } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

export default function Transactions() {
  usePageTitle('Transactions');
  const budget = useBudget();
  const {
    transactions, categories, members, accounts, settings,
    addTransaction, updateTransaction, deleteTransaction, deleteAllTransactions,
  } = budget;
  const [month, setMonth] = useState(currentMonth);
  const [allMonths, setAllMonths] = useState(false);
  const [categoryId, setCategoryId] = useState('all');
  const [memberId, setMemberId] = useState('all');
  const [type, setType] = useState('all');
  const [priority, setPriority] = useState('all');
  const [query, setQuery] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sort, setSort] = useState('date-desc');
  const [group, setGroup] = useState('none');
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const currency = settings.currency;

  const filtered = useMemo(() => {
    const { field, direction } = parseSort(sort);
    const matched = transactions.filter((item) => {
      if (!allMonths && !item.date.startsWith(month)) return false;
      if (categoryId === 'none' && item.categoryId) return false;
      if (categoryId !== 'all' && categoryId !== 'none' && item.categoryId !== categoryId) return false;
      if (memberId === 'none' && item.memberId) return false;
      if (memberId !== 'all' && memberId !== 'none' && item.memberId !== memberId) return false;
      if (type !== 'all' && item.type !== type) return false;
      if (priority === 'none' && item.priority) return false;
      if (priority !== 'all' && priority !== 'none' && item.priority !== priority) return false;
      if (!inAmountRange(item.amount, minAmount, maxAmount)) return false;
      return textIncludes(
        query,
        nameById(categories, item.categoryId, 'Uncategorized'),
        nameById(members, item.memberId, 'Unassigned'),
        nameById(accounts, item.accountId, ''),
        nameById(accounts, item.toAccountId, ''),
        item.note,
        item.type,
        priorityLabel(item.priority),
      );
    });
    return sortBy(matched, (item) => sortValue(item, field, categories, members, accounts), direction);
  }, [
    transactions, categories, members, accounts, allMonths, month, categoryId, memberId, type, priority, query, minAmount, maxAmount, sort,
  ]);

  const groups = useMemo(() => {
    const grouped = groupItems(filtered, group === 'none' ? null : (item) => transactionGroup(item, group, categories, members, accounts));
    if (group === 'none') return grouped;
    const { field, direction } = parseSort(sort);
    return sortBy(grouped, (entry) => {
      if (field === 'amount') return entry.items.reduce((sum, item) => sum + item.amount, 0);
      if (field === 'date') {
        return entry.items.reduce((edge, item) => {
          if (!edge) return item.date;
          return direction === 'desc' ? (item.date > edge ? item.date : edge) : (item.date < edge ? item.date : edge);
        }, '');
      }
      return entry.label;
    }, field === 'amount' || field === 'date' ? direction : 'asc');
  }, [filtered, group, sort, categories, members, accounts]);

  const totals = monthTotals(filtered, null);
  const hasUncategorized = transactions.some((item) => !item.categoryId);
  const hasUnassigned = transactions.some((item) => !item.memberId);

  function closeForm() {
    setOpen(false);
    setEditing(null);
  }

  function save(values) {
    if (editing) updateTransaction({ ...editing, ...values });
    else addTransaction(values);
    if (!allMonths) setMonth(values.date.slice(0, 7));
    closeForm();
  }

  function removeAll() {
    const count = transactions.length;
    if (count === 0) return;
    const message = count === 1
      ? 'Delete the only transaction? Categories, members, funds, and recurring items stay.'
      : `Delete all ${count} transactions? Categories, members, funds, and recurring items stay.`;
    if (window.confirm(message)) {
      deleteAllTransactions();
    }
  }

  function remove(item) {
    const label = item.type === 'saving'
      ? nameById(accounts, item.accountId, 'savings')
      : nameById(categories, item.categoryId, 'this');
    if (window.confirm(`Delete the ${label} transaction on ${formatDate(item.date)}?`)) {
      deleteTransaction(item.id);
    }
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Transactions</h1>
          <p className="lede">
            {allMonths ? 'Everything recorded so far.' : `Activity in ${monthLabel(month)}.`}
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn danger" onClick={removeAll} disabled={transactions.length === 0}>
            Delete all
          </button>
          <button type="button" className="btn" onClick={() => { setEditing(null); setOpen(true); }}>
            Add transaction
          </button>
        </div>
      </header>

      <div className="filters card">
        <MonthPicker value={month} onChange={setMonth} disabled={allMonths} />
        <label className="check">
          <input type="checkbox" checked={allMonths} onChange={(event) => setAllMonths(event.target.checked)} />
          All months
        </label>
        <label className="field">
          <span>Type</span>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="all">All</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
            <option value="saving">Savings</option>
          </select>
        </label>
        <label className="field">
          <span>Priority</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value)}>
            <option value="all">All</option>
            <option value="none">No priority</option>
            {PRIORITIES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Category</span>
          <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="all">All</option>
            {hasUncategorized && <option value="none">Uncategorized</option>}
            {[...categories].sort(byName).map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Member</span>
          <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
            <option value="all">All</option>
            {hasUnassigned && <option value="none">Unassigned</option>}
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Search</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Note, category, member" />
        </label>
        <label className="field">
          <span>Min amount</span>
          <input type="number" min="0" step="0.01" value={minAmount} placeholder="Any" onChange={(event) => setMinAmount(event.target.value)} />
        </label>
        <label className="field">
          <span>Max amount</span>
          <input type="number" min="0" step="0.01" value={maxAmount} placeholder="Any" onChange={(event) => setMaxAmount(event.target.value)} />
        </label>
        <label className="field">
          <span>Sort</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="date-desc">Date, newest</option>
            <option value="date-asc">Date, oldest</option>
            <option value="amount-desc">Amount, high to low</option>
            <option value="amount-asc">Amount, low to high</option>
            <option value="member-asc">Member, A to Z</option>
            <option value="member-desc">Member, Z to A</option>
            <option value="category-asc">Category, A to Z</option>
            <option value="category-desc">Category, Z to A</option>
            <option value="priority-asc">Priority, mandatory first</option>
            <option value="priority-desc">Priority, optional first</option>
            <option value="note-asc">Note, A to Z</option>
            <option value="note-desc">Note, Z to A</option>
          </select>
        </label>
        <label className="field">
          <span>Group</span>
          <select value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="none">None</option>
            <option value="member">Member</option>
            <option value="category">Category</option>
            <option value="type">Type</option>
            <option value="priority">Priority</option>
            <option value="month">Month</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="empty card">No transactions match these filters.</p>
      ) : (
        groups.map((entry) => {
          const groupTotals = monthTotals(entry.items, null);
          return (
            <section key={entry.id} className="group">
              {entry.label && (
                <div className="group-heading">
                  <h2>{entry.label}</h2>
                  <span>
                    {entry.items.length} · {formatSigned(Math.abs(groupTotals.balance), groupTotals.balance >= 0 ? 'income' : 'expense', currency)}
                  </span>
                </div>
              )}
              <div className="tx-list">
                {entry.items.map((item) => {
                  const fund = nameById(accounts, item.accountId, '');
                  const payTo = nameById(accounts, item.toAccountId, '');
                  const title = item.type === 'saving'
                    ? (fund || 'Sinking fund')
                    : nameById(categories, item.categoryId, 'Uncategorized');
                  return (
                  <article key={item.id} className="tx-row">
                    <time dateTime={item.date}>{formatDate(item.date)}</time>
                    <div>
                      <strong>
                        {title}
                        {item.recurringId && <span className="pill">Recurring</span>}
                        <span className={`pill priority-${item.priority || 'none'}`}>{priorityLabel(item.priority)}</span>
                        {item.type === 'expense' && payTo && <span className="pill">To {payTo}</span>}
                        {item.type === 'expense' && fund && <span className="pill">From {fund}</span>}
                      </strong>
                      {item.note && <span className="tx-note">{item.note}</span>}
                    </div>
                    <span>{nameById(members, item.memberId, 'Unassigned')}</span>
                    <span className={`amount ${item.type}`}>{formatSigned(item.amount, item.type, currency)}</span>
                    <div className="row-actions">
                      <button type="button" className="btn secondary" onClick={() => { setEditing(item); setOpen(true); }}>Edit</button>
                      <button type="button" className="btn danger" onClick={() => remove(item)}>Delete</button>
                    </div>
                  </article>
                  );
                })}
              </div>
            </section>
          );
        })
      )}

      {filtered.length > 0 && (
        <p className="totals-line">
          Income {formatSigned(totals.income, 'income', currency)}
          <span aria-hidden="true"> · </span>
          Expenses {formatSigned(totals.expense, 'expense', currency)}
          <span aria-hidden="true"> · </span>
          Saved {formatSigned(totals.saved, 'saving', currency)}
          <span aria-hidden="true"> · </span>
          Left {formatSigned(Math.abs(totals.left), totals.left >= 0 ? 'income' : 'expense', currency)}
        </p>
      )}

      {open && (
        <Modal title={editing ? 'Edit transaction' : 'Add transaction'} onClose={closeForm}>
          <TransactionForm
            categories={categories}
            members={members}
            accounts={accounts}
            initial={editing}
            onSubmit={save}
            onCancel={closeForm}
          />
        </Modal>
      )}
    </section>
  );
}

function sortValue(item, field, categories, members, accounts) {
  if (field === 'amount') return item.amount;
  if (field === 'member') return nameById(members, item.memberId, 'Unassigned');
  if (field === 'category') {
    return item.type === 'saving'
      ? nameById(accounts, item.accountId, 'Sinking fund')
      : nameById(categories, item.categoryId, 'Uncategorized');
  }
  if (field === 'note') return item.note || '';
  if (field === 'priority') return priorityRank(item.priority);
  return item.date;
}

function transactionGroup(item, group, categories, members, accounts) {
  if (group === 'member') {
    return { id: item.memberId || 'none', label: nameById(members, item.memberId, 'Unassigned') };
  }
  if (group === 'category') {
    if (item.type === 'saving') return { id: item.accountId || 'saving', label: nameById(accounts, item.accountId, 'Savings') };
    return { id: item.categoryId || 'none', label: nameById(categories, item.categoryId, 'Uncategorized') };
  }
  if (group === 'type') {
    return { id: item.type, label: typeLabel(item.type) };
  }
  if (group === 'priority') {
    return { id: item.priority || 'none', label: priorityLabel(item.priority) };
  }
  return { id: item.date.slice(0, 7), label: monthLabel(item.date.slice(0, 7)) };
}
