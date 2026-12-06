import { useMemo, useState } from 'react';
import ColorSwatches from '../components/ColorSwatches.jsx';
import Modal from '../components/Modal.jsx';
import MonthPicker from '../components/MonthPicker.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { nextColor } from '../store/storage.js';
import { currentMonth, formatMoney, monthLabel, roundMoney } from '../utils/format.js';
import { parseSort, sortBy } from '../utils/listing.js';
import { monthTransactions } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

const EMPTY = { name: '', type: 'expense', monthlyLimit: '', color: '' };

export default function Budgets() {
  usePageTitle('Budgets');
  const { categories, transactions, members, settings, addCategory, updateCategory, deleteCategory } = useBudget();
  const [month, setMonth] = useState(currentMonth);
  const [memberId, setMemberId] = useState('all');
  const [sort, setSort] = useState('name-asc');
  const [overOnly, setOverOnly] = useState(false);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const currency = settings.currency;

  const spent = useMemo(() => {
    const map = new Map();
    for (const item of monthTransactions(transactions, month)) {
      if (!item.categoryId) continue;
      if (memberId === 'none' && item.memberId) continue;
      if (memberId !== 'all' && memberId !== 'none' && item.memberId !== memberId) continue;
      const key = `${item.categoryId}|${item.type}`;
      map.set(key, roundMoney((map.get(key) || 0) + item.amount));
    }
    return map;
  }, [transactions, month, memberId]);

  function openNew() {
    setError('');
    setDraft({ ...EMPTY, color: nextColor(categories) });
  }

  function openEdit(category) {
    setError('');
    setDraft({
      ...category,
      monthlyLimit: category.monthlyLimit ? String(category.monthlyLimit) : '',
    });
  }

  function save(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('Enter a category name.');
      return;
    }
    const payload = {
      name,
      type: draft.type,
      monthlyLimit: roundMoney(draft.monthlyLimit || 0),
      color: draft.color,
    };
    if (draft.id) updateCategory({ ...payload, id: draft.id });
    else addCategory(payload);
    setDraft(null);
  }

  function remove(category) {
    const count = transactions.filter((item) => item.categoryId === category.id).length;
    const detail = count > 0
      ? ` ${count} transaction${count === 1 ? '' : 's'} will become uncategorized.`
      : '';
    if (window.confirm(`Delete ${category.name}?${detail}`)) deleteCategory(category.id);
  }

  const groups = [
    ['expense', 'Expenses'],
    ['income', 'Income'],
  ];

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Budgets</h1>
          <p className="lede">Monthly limits for {monthLabel(month)}. Bars turn red when an expense category goes over.</p>
        </div>
        <div className="header-actions">
          <MonthPicker value={month} onChange={setMonth} />
          <button type="button" className="btn" onClick={openNew}>Add category</button>
        </div>
      </header>

      <div className="filters card">
        <label className="field">
          <span>Member</span>
          <select value={memberId} onChange={(event) => setMemberId(event.target.value)}>
            <option value="all">Everyone</option>
            <option value="none">Unassigned</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Sort</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="name-asc">Name, A to Z</option>
            <option value="name-desc">Name, Z to A</option>
            <option value="spent-desc">Spent, high to low</option>
            <option value="spent-asc">Spent, low to high</option>
            <option value="limit-desc">Limit, high to low</option>
            <option value="limit-asc">Limit, low to high</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={overOnly} onChange={(event) => setOverOnly(event.target.checked)} />
          Over budget only
        </label>
      </div>

      {groups.map(([type, label]) => {
        const { field, direction } = parseSort(sort);
        let items = categories.filter((category) => category.type === type);
        if (overOnly) {
          items = items.filter((category) => {
            const actual = spent.get(`${category.id}|${category.type}`) || 0;
            return category.type === 'expense' && category.monthlyLimit > 0 && actual > category.monthlyLimit;
          });
        }
        items = sortBy(items, (category) => {
          if (field === 'spent') return spent.get(`${category.id}|${category.type}`) || 0;
          if (field === 'limit') return category.monthlyLimit || 0;
          return category.name;
        }, direction);
        return (
          <div key={type} className="group">
            <h2>{label}</h2>
            {items.length === 0 ? (
              <p className="empty">
                {overOnly ? `No ${label.toLowerCase()} categories are over budget.` : `No ${label.toLowerCase()} categories yet.`}
              </p>
            ) : (
              <div className="card-grid">
                {items.map((category) => {
                  const actual = spent.get(`${category.id}|${category.type}`) || 0;
                  const limit = category.monthlyLimit || 0;
                  const over = type === 'expense' && limit > 0 && actual > limit;
                  const limitLabel = limit > 0 ? formatMoney(limit, currency) : 'No limit';
                  return (
                    <article key={category.id} className="card budget-card">
                      <header>
                        <span className="dot" style={{ background: category.color }} />
                        <h3>{category.name}</h3>
                      </header>
                      <ProgressBar
                        value={actual}
                        max={limit}
                        over={over}
                        label={`${category.name}: ${formatMoney(actual, currency)} of ${limitLabel}`}
                      />
                      <p className={over ? 'over-text' : 'muted'}>
                        {formatMoney(actual, currency)} of {limitLabel}
                        {over && ` · ${formatMoney(actual - limit, currency)} over`}
                      </p>
                      <div className="row-actions">
                        <button type="button" className="btn secondary" onClick={() => openEdit(category)}>Edit</button>
                        <button type="button" className="btn danger" onClick={() => remove(category)}>Delete</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {draft && (
        <Modal title={draft.id ? 'Edit category' : 'Add category'} onClose={() => setDraft(null)}>
          <form onSubmit={save} className="stack-form">
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={40} required />
            </label>
            <label className="field">
              <span>Type</span>
              <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>
            <label className="field">
              <span>{draft.type === 'income' ? 'Monthly goal (optional)' : 'Monthly limit'}</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={draft.monthlyLimit}
                onChange={(event) => setDraft({ ...draft, monthlyLimit: event.target.value })}
              />
            </label>
            <div className="field">
              <span>Color</span>
              <ColorSwatches value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="btn">{draft.id ? 'Save changes' : 'Add category'}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
