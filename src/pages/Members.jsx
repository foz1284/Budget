import { useMemo, useState } from 'react';
import ColorSwatches from '../components/ColorSwatches.jsx';
import Modal from '../components/Modal.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { nextColor } from '../store/storage.js';
import { formatMoney } from '../utils/format.js';
import { parseSort, sortBy, textIncludes } from '../utils/listing.js';
import { sumAmounts } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

export default function Members() {
  usePageTitle('Members');
  const { members, transactions, settings, addMember, updateMember, deleteMember } = useBudget();
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name-asc');
  const currency = settings.currency;

  function save(event) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('Enter a name.');
      return;
    }
    if (draft.id) updateMember({ id: draft.id, name, color: draft.color });
    else addMember({ name, color: draft.color });
    setDraft(null);
  }

  const visible = useMemo(() => {
    const { field, direction } = parseSort(sort);
    const rows = members.map((member) => {
      const theirs = transactions.filter((item) => item.memberId === member.id);
      return {
        id: member.id,
        member,
        count: theirs.length,
        spent: sumAmounts(theirs.filter((item) => item.type === 'expense')),
        earned: sumAmounts(theirs.filter((item) => item.type === 'income')),
      };
    }).filter((row) => textIncludes(query, row.member.name));
    return sortBy(rows, (row) => (field === 'name' ? row.member.name : row[field]), direction);
  }, [members, transactions, query, sort]);

  function remove(member) {
    const count = transactions.filter((item) => item.memberId === member.id).length;
    const fallback = members.find((item) => item.id !== member.id);
    const reassignment = fallback
      ? ` Their transactions will be reassigned to ${fallback.name}.`
      : ' Their transactions will be unassigned.';
    const detail = count > 0 ? reassignment : '';
    if (window.confirm(`Remove ${member.name}?${detail}`)) deleteMember(member.id);
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Members</h1>
          <p className="lede">People in the household, so each transaction can record who spent or earned it.</p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError('');
            setDraft({ name: '', color: nextColor(members) });
          }}
        >
          Add member
        </button>
      </header>

      {members.length > 0 && (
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
              <option value="spent-desc">Spent, high to low</option>
              <option value="spent-asc">Spent, low to high</option>
              <option value="earned-desc">Earned, high to low</option>
              <option value="earned-asc">Earned, low to high</option>
              <option value="count-desc">Transactions, most first</option>
              <option value="count-asc">Transactions, fewest first</option>
            </select>
          </label>
        </div>
      )}

      {members.length === 0 ? (
        <p className="empty card">No household members yet.</p>
      ) : visible.length === 0 ? (
        <p className="empty card">No members match that search.</p>
      ) : (
        <div className="card-grid">
          {visible.map(({ member, spent, earned, count }) => {
            return (
              <article key={member.id} className="card member-card">
                <header>
                  <span className="avatar" style={{ background: member.color }} aria-hidden="true">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                  <h2>{member.name}</h2>
                </header>
                <p className="muted">{count} transaction{count === 1 ? '' : 's'}</p>
                <p>Spent {formatMoney(spent, currency)}</p>
                <p>Earned {formatMoney(earned, currency)}</p>
                <div className="row-actions">
                  <button type="button" className="btn secondary" onClick={() => { setError(''); setDraft(member); }}>Edit</button>
                  <button type="button" className="btn danger" onClick={() => remove(member)}>Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {draft && (
        <Modal title={draft.id ? 'Edit member' : 'Add member'} onClose={() => setDraft(null)}>
          <form onSubmit={save} className="stack-form">
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={40} required />
            </label>
            <div className="field">
              <span>Color</span>
              <ColorSwatches value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="btn">{draft.id ? 'Save changes' : 'Add member'}</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
