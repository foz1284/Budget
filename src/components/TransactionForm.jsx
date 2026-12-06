import { useState } from 'react';
import { byName, todayISO } from '../utils/format.js';
import { PRIORITIES } from '../utils/priority.js';

const TYPES = [
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['saving', 'Save'],
];

export default function TransactionForm({ categories, members, accounts = [], initial, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => ({
    date: initial?.date || todayISO(),
    amount: initial ? String(initial.amount) : '',
    type: initial?.type || 'expense',
    categoryId: initial?.categoryId || '',
    memberId: initial ? (initial.memberId || '') : (members[0]?.id || ''),
    accountId: initial?.accountId || '',
    toAccountId: initial?.toAccountId || '',
    priority: initial?.priority || '',
    note: initial?.note || '',
  }));
  const [error, setError] = useState('');

  const categoryOptions = categories.filter((item) => item.type === values.type).sort(byName);

  function update(field, value) {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === 'type') {
        if (value === 'saving') next.categoryId = '';
        if (value !== 'expense') next.toAccountId = '';
        if (value === 'income') next.accountId = '';
        if (value === 'expense' && current.type === 'saving') next.accountId = '';
        if (value !== 'saving' && !categories.some((item) => item.id === current.categoryId && item.type === value)) {
          next.categoryId = '';
        }
      }
      return next;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const amount = Number(values.amount);
    if (!values.date) {
      setError('Choose a date.');
      return;
    }
    if (!(amount > 0)) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!values.priority) {
      setError('Choose a priority.');
      return;
    }
    if (values.type === 'expense' && values.toAccountId && values.toAccountId === values.accountId) {
      setError('Pay into a different fund from the one this is paid from.');
      return;
    }
    if (values.type === 'saving') {
      if (accounts.length === 0) {
        setError('Add a sinking fund on the Funds page first.');
        return;
      }
      if (!values.accountId) {
        setError('Choose the fund this saves into.');
        return;
      }
    } else if (categoryOptions.length > 0 && !values.categoryId) {
      setError('Choose a category.');
      return;
    } else if (categoryOptions.length === 0) {
      setError(`Add a ${values.type} category on the Budgets page first.`);
      return;
    }
    onSubmit({
      date: values.date,
      amount,
      type: values.type,
      categoryId: values.type === 'saving' ? null : (values.categoryId || null),
      memberId: values.memberId || null,
      accountId: values.type === 'income' ? null : (values.accountId || null),
      toAccountId: values.type === 'expense' ? (values.toAccountId || null) : null,
      priority: values.priority,
      note: values.note,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="stack-form">
      <div className="segmented" role="group" aria-label="Type">
        {TYPES.map(([type, label]) => (
          <button
            key={type}
            type="button"
            aria-pressed={values.type === type}
            onClick={() => update('type', type)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="form-grid">
        <label className="field">
          <span>Date</span>
          <input type="date" value={values.date} onChange={(event) => update('date', event.target.value)} required />
        </label>
        <label className="field">
          <span>Amount</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={values.amount}
            onChange={(event) => update('amount', event.target.value)}
            required
          />
        </label>
        {values.type === 'saving' ? (
          <label className="field">
            <span>Pay into</span>
            <select value={values.accountId} onChange={(event) => update('accountId', event.target.value)} required>
              <option value="">Choose a fund</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="field">
            <span>Category</span>
            <select value={values.categoryId} onChange={(event) => update('categoryId', event.target.value)} required>
              <option value="">Choose a category</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Member</span>
          <select value={values.memberId} onChange={(event) => update('memberId', event.target.value)}>
            <option value="">Unassigned</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
        </label>
      </div>
      {values.type === 'expense' && accounts.length > 0 && (
        <>
          <label className="field">
            <span>Pay to fund (optional)</span>
            <select value={values.toAccountId} onChange={(event) => update('toAccountId', event.target.value)}>
              <option value="">Don’t add to a fund</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Pay from fund (optional)</span>
            <select value={values.accountId} onChange={(event) => update('accountId', event.target.value)}>
              <option value="">This month’s money</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </label>
          <p className="hint">Paying to a fund still counts as this expense, and the amount is added to the fund. Paying from a fund spends money already saved there.</p>
        </>
      )}
      {values.type === 'expense' && accounts.length === 0 && (
        <p className="hint">Add a sinking fund if this expense should build one, such as a car replacement fund.</p>
      )}
      {values.type === 'saving' && (
        <p className="hint">This is set aside, not spent. It increases the fund and counts toward net balance.</p>
      )}
      <label className="field">
        <span>Priority</span>
        <select value={values.priority} onChange={(event) => update('priority', event.target.value)} required>
          <option value="">Choose a priority</option>
          {PRIORITIES.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Note</span>
        <input
          type="text"
          maxLength={200}
          value={values.note}
          onChange={(event) => update('note', event.target.value)}
          placeholder="Optional"
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn">{initial ? 'Save changes' : 'Add transaction'}</button>
      </div>
    </form>
  );
}
