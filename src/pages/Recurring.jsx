import { useMemo, useState } from 'react';
import ColorSwatches from '../components/ColorSwatches.jsx';
import Modal from '../components/Modal.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { nextColor } from '../store/storage.js';
import { byName, currentMonth, formatDate, formatSigned, monthLabel, todayISO, typeLabel } from '../utils/format.js';
import { groupItems, inAmountRange, parseSort, sortBy, textIncludes } from '../utils/listing.js';
import { PRIORITIES, priorityLabel, priorityRank } from '../utils/priority.js';
import { countMonthTransactions, nextOccurrence } from '../utils/recurring.js';
import { nameById } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

const FREQUENCIES = [
  ['weekly', 'Weekly'],
  ['monthly', 'Monthly'],
  ['yearly', 'Yearly'],
];

export default function Recurring() {
  usePageTitle('Recurring');
  const budget = useBudget();
  const {
    recurring, transactions, categories, members, accounts, settings,
    addRecurring, updateRecurring, deleteRecurring, generateMonth,
  } = budget;
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('all');
  const [categoryId, setCategoryId] = useState('all');
  const [memberId, setMemberId] = useState('all');
  const [frequency, setFrequency] = useState('all');
  const [priority, setPriority] = useState('all');
  const [query, setQuery] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [sort, setSort] = useState('amount-desc');
  const [group, setGroup] = useState('none');
  const [notice, setNotice] = useState('');
  const currency = settings.currency;
  const today = todayISO();

  function openNew() {
    setError('');
    setDraft({
      amount: '',
      type: 'expense',
      categoryId: '',
      memberId: '',
      accountId: '',
      toAccountId: '',
      priority: '',
      note: '',
      frequency: 'monthly',
      startDate: today,
      endDate: '',
    });
  }

  function openEdit(item) {
    setError('');
    setDraft({
      ...item,
      amount: String(item.amount),
      categoryId: item.categoryId || '',
      memberId: item.memberId || '',
      accountId: item.accountId || '',
      toAccountId: item.toAccountId || '',
      priority: item.priority || '',
      endDate: item.endDate || '',
    });
  }

  function save(event) {
    event.preventDefault();
    const amount = Number(draft.amount);
    if (!(amount > 0)) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!draft.startDate) {
      setError('Choose a start date.');
      return;
    }
    if (draft.endDate && draft.endDate < draft.startDate) {
      setError('The end date must be on or after the start date.');
      return;
    }
    if (!draft.priority) {
      setError('Choose a priority.');
      return;
    }
    if (draft.type === 'expense' && draft.toAccountId && draft.toAccountId === draft.accountId) {
      setError('Pay into a different fund from the one this is paid from.');
      return;
    }
    if (draft.type === 'saving') {
      if (accounts.length === 0) {
        setError('Add a sinking fund on the Funds page first.');
        return;
      }
      if (!draft.accountId) {
        setError('Choose the fund this saves into.');
        return;
      }
    } else {
      const options = categories.filter((item) => item.type === draft.type);
      if (options.length > 0 && !draft.categoryId) {
        setError('Choose a category.');
        return;
      }
    }
    const payload = {
      amount,
      type: draft.type,
      categoryId: draft.type === 'saving' ? null : (draft.categoryId || null),
      memberId: draft.memberId || null,
      accountId: draft.type === 'income' ? null : (draft.accountId || null),
      toAccountId: draft.type === 'expense' ? (draft.toAccountId || null) : null,
      priority: draft.priority,
      note: draft.note,
      frequency: draft.frequency,
      startDate: draft.startDate,
      endDate: draft.endDate || null,
    };
    if (draft.id) updateRecurring({ ...payload, id: draft.id });
    else addRecurring(payload);
    setDraft(null);
  }

  function patch(item, changes) {
    const next = {
      id: item.id,
      amount: item.amount,
      type: item.type,
      categoryId: item.categoryId,
      memberId: item.memberId,
      accountId: item.accountId,
      toAccountId: item.toAccountId,
      priority: item.priority,
      note: item.note,
      frequency: item.frequency,
      startDate: item.startDate,
      endDate: item.endDate,
      ...changes,
    };
    if (next.type === 'expense' && next.toAccountId && next.toAccountId === next.accountId) {
      if (Object.prototype.hasOwnProperty.call(changes, 'toAccountId')) next.accountId = null;
      else next.toAccountId = null;
    }
    updateRecurring(next);
  }

  function createThisMonth() {
    const month = currentMonth();
    const label = monthLabel(month);
    const count = countMonthTransactions({ recurring, transactions }, month);
    if (count === 0) {
      setNotice(`Nothing new to add for ${label}.`);
      return;
    }
    const noun = count === 1 ? 'transaction' : 'transactions';
    if (window.confirm(`Add ${count} ${noun} for ${label}?`)) {
      generateMonth(month);
      setNotice(`Added ${count} ${noun} for ${label}.`);
    }
  }

  function remove(item) {
    if (window.confirm('Stop this recurring item? Transactions already added will stay in your history.')) {
      deleteRecurring(item.id);
    }
  }

  const categoryOptions = draft ? categories.filter((item) => item.type === draft.type).sort(byName) : [];
  const visible = useMemo(() => {
    const { field, direction } = parseSort(sort);
    const matched = recurring.filter((item) => {
      if (type !== 'all' && item.type !== type) return false;
      if (categoryId === 'none' && item.categoryId) return false;
      if (categoryId !== 'all' && categoryId !== 'none' && item.categoryId !== categoryId) return false;
      if (memberId === 'none' && item.memberId) return false;
      if (memberId !== 'all' && memberId !== 'none' && item.memberId !== memberId) return false;
      if (frequency !== 'all' && item.frequency !== frequency) return false;
      if (priority === 'none' && item.priority) return false;
      if (priority !== 'all' && priority !== 'none' && item.priority !== priority) return false;
      if (!inAmountRange(item.amount, minAmount, maxAmount)) return false;
      return textIncludes(
        query,
        nameById(categories, item.categoryId, ''),
        nameById(members, item.memberId, ''),
        nameById(accounts, item.accountId, ''),
        nameById(accounts, item.toAccountId, ''),
        item.note,
        labelFor(item.frequency),
        priorityLabel(item.priority),
      );
    });
    return sortBy(matched, (item) => recurringSortValue(item, field, categories, members, accounts, today), direction);
  }, [recurring, categories, members, accounts, type, categoryId, memberId, frequency, priority, query, minAmount, maxAmount, sort, today]);
  const groups = useMemo(() => {
    const grouped = groupItems(visible, group === 'none' ? null : (item) => recurringGroup(item, group, categories, members, accounts));
    if (group === 'none') return grouped;
    return sortBy(grouped, (entry) => entry.label, 'asc');
  }, [visible, group, categories, members, accounts]);

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Recurring</h1>
          <p className="lede">Bills, income, and savings that repeat. A save pays into a sinking fund and is not an expense.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn secondary" onClick={createThisMonth} disabled={recurring.length === 0}>
            Create this month
          </button>
          <button type="button" className="btn" onClick={openNew}>Add recurring</button>
        </div>
      </header>

      {notice && <p className="banner" role="status">{notice}</p>}

      {recurring.length > 0 && (
        <div className="filters card">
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
            <span>Category</span>
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="all">All</option>
              <option value="none">Uncategorized</option>
              {[...categories].sort(byName).map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Member</span>
            <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
              <option value="all">All</option>
              <option value="none">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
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
            <span>Frequency</span>
            <select value={frequency} onChange={(event) => setFrequency(event.target.value)}>
              <option value="all">All</option>
              {FREQUENCIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Search</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Note or category" />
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
              <option value="amount-desc">Amount, high to low</option>
              <option value="amount-asc">Amount, low to high</option>
              <option value="next-asc">Next date, soonest</option>
              <option value="next-desc">Next date, latest</option>
              <option value="priority-asc">Priority, mandatory first</option>
              <option value="priority-desc">Priority, optional first</option>
              <option value="member-asc">Member, A to Z</option>
              <option value="category-asc">Category, A to Z</option>
              <option value="frequency-asc">Frequency</option>
            </select>
          </label>
          <label className="field">
            <span>Group</span>
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="none">None</option>
              <option value="member">Member</option>
              <option value="category">Category</option>
              <option value="type">Type</option>
              <option value="frequency">Frequency</option>
              <option value="priority">Priority</option>
            </select>
          </label>
        </div>
      )}

      {recurring.length === 0 ? (
        <p className="empty card">No recurring bills or income yet.</p>
      ) : visible.length === 0 ? (
        <p className="empty card">No recurring items match these filters.</p>
      ) : (
        groups.map((entry) => (
          <section key={entry.id} className="group">
            {entry.label && (
              <div className="group-heading">
                <h2>{entry.label}</h2>
                <span>{entry.items.length}</span>
              </div>
            )}
            <div className="tx-list">
          {entry.items.map((item) => {
            const count = transactions.filter((tx) => tx.recurringId === item.id).length;
            const next = nextOccurrence(item, today);
            const categoryChoices = categories.filter((entry) => entry.type === item.type).sort(byName);
            return (
              <article key={item.id} className="tx-row recurring-row">
                <div>
                  <strong>
                    {item.type === 'saving' ? (
                      <select
                        className="inline-select"
                        aria-label="Pay into"
                        value={item.accountId || ''}
                        onChange={(event) => patch(item, { accountId: event.target.value || null })}
                      >
                        {!item.accountId && <option value="">Choose a fund</option>}
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>{account.name}</option>
                        ))}
                      </select>
                    ) : (
                      <select
                        className="inline-select"
                        aria-label="Category"
                        value={item.categoryId || ''}
                        onChange={(event) => patch(item, { categoryId: event.target.value || null })}
                      >
                        {!item.categoryId && <option value="">Uncategorized</option>}
                        {categoryChoices.map((choice) => (
                          <option key={choice.id} value={choice.id}>{choice.name}</option>
                        ))}
                      </select>
                    )}
                    <select
                      className="inline-select pill"
                      aria-label="Frequency"
                      value={item.frequency}
                      onChange={(event) => patch(item, { frequency: event.target.value })}
                    >
                      {FREQUENCIES.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    <select
                      className={`inline-select pill priority-${item.priority || 'none'}`}
                      aria-label="Priority"
                      value={item.priority || ''}
                      onChange={(event) => {
                        if (event.target.value) patch(item, { priority: event.target.value });
                      }}
                    >
                      {!item.priority && <option value="">No priority</option>}
                      {PRIORITIES.map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                    {item.type === 'expense' && accounts.length > 0 && (
                      <select
                        className="inline-select pill"
                        aria-label="Pay to fund"
                        value={item.toAccountId || ''}
                        onChange={(event) => patch(item, { toAccountId: event.target.value || null })}
                      >
                        <option value="">No fund</option>
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>To {account.name}</option>
                        ))}
                      </select>
                    )}
                    {item.type === 'expense' && accounts.length > 0 && (
                      <select
                        className="inline-select pill"
                        aria-label="Pay from fund"
                        value={item.accountId || ''}
                        onChange={(event) => patch(item, { accountId: event.target.value || null })}
                      >
                        <option value="">This month’s money</option>
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>From {account.name}</option>
                        ))}
                      </select>
                    )}
                  </strong>
                  <span className="tx-note">
                    {item.note || 'No note'}
                    {' · '}
                    <select
                      className="inline-select note"
                      aria-label="Member"
                      value={item.memberId || ''}
                      onChange={(event) => patch(item, { memberId: event.target.value || null })}
                    >
                      <option value="">Unassigned</option>
                      {members.map((person) => (
                        <option key={person.id} value={person.id}>{person.name}</option>
                      ))}
                    </select>
                    {' · '}
                    {count} recorded
                    {next ? ` · next ${formatDate(next)}` : ' · ended'}
                  </span>
                </div>
                <span className={`amount ${item.type}`}>{formatSigned(item.amount, item.type, currency)}</span>
                <div className="row-actions">
                  <button type="button" className="btn secondary" onClick={() => openEdit(item)}>Edit</button>
                  <button type="button" className="btn danger" onClick={() => remove(item)}>Delete</button>
                </div>
              </article>
            );
          })}
            </div>
          </section>
        ))
      )}

      {draft && (
        <Modal title={draft.id ? 'Edit recurring item' : 'Add recurring item'} onClose={() => setDraft(null)}>
          <form onSubmit={save} className="stack-form">
            <div className="segmented" role="group" aria-label="Type">
              {[['expense', 'Expense'], ['income', 'Income'], ['saving', 'Save']].map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={draft.type === type}
                  onClick={() => setDraft({
                    ...draft,
                    type,
                    categoryId: type === 'saving' || !categories.some((item) => item.id === draft.categoryId && item.type === type) ? '' : draft.categoryId,
                    accountId: type === 'income' || (type === 'expense' && draft.type === 'saving') ? '' : draft.accountId,
                    toAccountId: type === 'expense' ? draft.toAccountId : '',
                  })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Amount</span>
                <input type="number" min="0.01" step="0.01" value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} required />
              </label>
              <label className="field">
                <span>Frequency</span>
                <select value={draft.frequency} onChange={(event) => setDraft({ ...draft, frequency: event.target.value })}>
                  {FREQUENCIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {draft.type === 'saving' ? (
                <label className="field">
                  <span>Pay into</span>
                  <select value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })} required>
                    <option value="">Choose a fund</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="field">
                  <span>Category</span>
                  <select value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })} required={categoryOptions.length > 0}>
                    <option value="">Choose a category</option>
                    {categoryOptions.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span>Member</span>
                <select value={draft.memberId} onChange={(event) => setDraft({ ...draft, memberId: event.target.value })}>
                  <option value="">Unassigned</option>
                  {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Starts</span>
                <input type="date" value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} required />
              </label>
              <label className="field">
                <span>Ends (optional)</span>
                <input type="date" value={draft.endDate} onChange={(event) => setDraft({ ...draft, endDate: event.target.value })} />
              </label>
            </div>
            {draft.type === 'expense' && accounts.length > 0 && (
              <>
                <label className="field">
                  <span>Pay to fund (optional)</span>
                  <select value={draft.toAccountId} onChange={(event) => setDraft({ ...draft, toAccountId: event.target.value })}>
                    <option value="">Don’t add to a fund</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Pay from fund (optional)</span>
                  <select value={draft.accountId} onChange={(event) => setDraft({ ...draft, accountId: event.target.value })}>
                    <option value="">This month’s money</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.name}</option>
                    ))}
                  </select>
                </label>
                <p className="hint">Paying to a fund still counts as this expense, and each due date adds the amount to the fund.</p>
              </>
            )}
            {draft.type === 'expense' && accounts.length === 0 && (
              <p className="hint">Add a sinking fund if this expense should build one, such as a car replacement fund.</p>
            )}
            {draft.type === 'saving' && (
              <p className="hint">Each due date adds to the fund. It is not counted as spending.</p>
            )}
            <label className="field">
              <span>Priority</span>
              <select value={draft.priority} onChange={(event) => setDraft({ ...draft, priority: event.target.value })} required>
                <option value="">Choose a priority</option>
                {PRIORITIES.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Note</span>
              <input type="text" maxLength={200} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} />
            </label>
            <p className="hint">Due dates through today are added as transactions right away. Ones already created stay as they are.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="btn">{draft.id ? 'Save changes' : 'Add recurring'}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function labelFor(frequency) {
  return FREQUENCIES.find(([value]) => value === frequency)?.[1] || 'Monthly';
}

function recurringSortValue(item, field, categories, members, accounts, today) {
  if (field === 'amount') return item.amount;
  if (field === 'member') return nameById(members, item.memberId, 'Unassigned');
  if (field === 'category') {
    return item.type === 'saving'
      ? nameById(accounts, item.accountId, 'Sinking fund')
      : nameById(categories, item.categoryId, 'Uncategorized');
  }
  if (field === 'frequency') return item.frequency;
  if (field === 'priority') return priorityRank(item.priority);
  return nextOccurrence(item, today) || '9999-99-99';
}

function recurringGroup(item, group, categories, members, accounts) {
  if (group === 'member') return { id: item.memberId || 'none', label: nameById(members, item.memberId, 'Unassigned') };
  if (group === 'category') {
    if (item.type === 'saving') return { id: item.accountId || 'saving', label: nameById(accounts, item.accountId, 'Savings') };
    return { id: item.categoryId || 'none', label: nameById(categories, item.categoryId, 'Uncategorized') };
  }
  if (group === 'type') return { id: item.type, label: typeLabel(item.type) };
  if (group === 'priority') return { id: item.priority || 'none', label: priorityLabel(item.priority) };
  return { id: item.frequency, label: labelFor(item.frequency) };
}
