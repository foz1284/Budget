import { useMemo, useState } from 'react';
import ColorSwatches from '../components/ColorSwatches.jsx';
import Modal from '../components/Modal.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { nextColor } from '../store/storage.js';
import { formatMoney } from '../utils/format.js';
import { parseSort, sortBy, textIncludes } from '../utils/listing.js';
import { accountBalance, netBalance } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

const EMPTY = { name: '', color: '', target: '', openingBalance: '' };

export default function Funds() {
  usePageTitle('Sinking funds');
  const { accounts, transactions, recurring, settings, addAccount, updateAccount, deleteAccount } = useBudget();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name-asc');
  const currency = settings.currency;
  const balance = netBalance(accounts, transactions);

  function save(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('Enter a name.');
      return;
    }
    const payload = {
      name,
      color: draft.color,
      target: draft.target === '' ? 0 : Number(draft.target),
      openingBalance: draft.openingBalance === '' ? 0 : Number(draft.openingBalance),
    };
    if (!Number.isFinite(payload.target) || payload.target < 0) {
      setError('Enter a target of zero or more, or leave it blank.');
      return;
    }
    if (!Number.isFinite(payload.openingBalance)) {
      setError('Enter the amount already in this fund, or leave it blank.');
      return;
    }
    if (draft.id) updateAccount({ ...payload, id: draft.id });
    else addAccount(payload);
    setDraft(null);
  }

  const visible = useMemo(() => {
    const { field, direction } = parseSort(sort);
    const rows = accounts.map((account) => ({
      id: account.id,
      account,
      balance: accountBalance(account, transactions),
    })).filter((row) => textIncludes(query, row.account.name));
    return sortBy(rows, (row) => (field === 'name' ? row.account.name : row[field]), direction);
  }, [accounts, transactions, query, sort]);

  function remove(account) {
    const linked = [...transactions, ...recurring].filter((item) => item.accountId === account.id || item.toAccountId === account.id).length;
    const detail = linked > 0
      ? ' Contributions already recorded stay in your history, but they will no longer count toward a fund.'
      : '';
    if (window.confirm(`Remove ${account.name}?${detail}`)) deleteAccount(account.id);
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Sinking funds</h1>
          <p className="lede">
            Pots you pay into over time. Savings and expenses paid to a fund add to them. Net balance is what is still in them.
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('');
            setDraft({ ...EMPTY, color: nextColor(accounts) });
          }}
        >
          Add fund
        </button>
      </header>

      <article className="card stat balance-total">
        <p className="stat-label">Net balance</p>
        <p className={`stat-value ${balance < 0 ? 'negative' : 'positive'}`}>{formatMoney(balance, currency)}</p>
      </article>

      {accounts.length > 0 && (
        <div className="filters card">
          <label className="field">
            <span>Search</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name" />
          </label>
          <label className="field">
            <span>Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="name-asc">Name, A to Z</option>
              <option value="name-desc">Name, Z to A</option>
              <option value="balance-desc">Balance, high to low</option>
              <option value="balance-asc">Balance, low to high</option>
            </select>
          </label>
        </div>
      )}

      {accounts.length === 0 ? (
        <p className="empty card">No sinking funds yet. Add one, then pay a save or an expense into it.</p>
      ) : visible.length === 0 ? (
        <p className="empty card">No funds match that search.</p>
      ) : (
        <div className="card-grid">
          {visible.map(({ account, balance }) => (
            <article key={account.id} className="card member-card">
              <header>
                <span className="avatar" style={{ background: account.color }} aria-hidden="true">
                  {account.name.slice(0, 1).toUpperCase()}
                </span>
                <h2>{account.name}</h2>
              </header>
              <p className={balance < 0 ? 'negative' : ''}>Balance {formatMoney(balance, currency)}</p>
              {account.target > 0 ? (
                <>
                  <ProgressBar
                    value={Math.max(0, balance)}
                    max={account.target}
                    label={`${account.name} progress toward ${formatMoney(account.target, currency)}`}
                  />
                  <p className="muted">Target {formatMoney(account.target, currency)}</p>
                </>
              ) : (
                <p className="muted">No target</p>
              )}
              {account.openingBalance !== 0 && (
                <p className="muted">Started at {formatMoney(account.openingBalance, currency)}</p>
              )}
              <div className="row-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => {
                    setError('');
                    setDraft({
                      ...account,
                      target: account.target ? String(account.target) : '',
                      openingBalance: account.openingBalance ? String(account.openingBalance) : '',
                    });
                  }}
                >
                  Edit
                </button>
                <button type="button" className="btn danger" onClick={() => remove(account)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {draft && (
        <Modal title={draft.id ? 'Edit sinking fund' : 'Add sinking fund'} onClose={() => setDraft(null)}>
          <form onSubmit={save} className="stack-form">
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={40} required />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Already saved</span>
                <input
                  type="number"
                  step="0.01"
                  value={draft.openingBalance}
                  onChange={(event) => setDraft({ ...draft, openingBalance: event.target.value })}
                  placeholder="0"
                />
              </label>
              <label className="field">
                <span>Target (optional)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.target}
                  onChange={(event) => setDraft({ ...draft, target: event.target.value })}
                  placeholder="No target"
                />
              </label>
            </div>
            <div className="field">
              <span>Color</span>
              <ColorSwatches value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
            </div>
            <p className="hint">Saves and expenses can pay into this fund. Spending paid from it later lowers the balance.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="btn">{draft.id ? 'Save changes' : 'Add fund'}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
