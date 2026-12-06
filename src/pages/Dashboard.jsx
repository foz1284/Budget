import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import MonthPicker from '../components/MonthPicker.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import { useBudget } from '../store/BudgetContext.jsx';
import { currentMonth, formatDate, formatMoney, formatSigned, monthLabel } from '../utils/format.js';
import { sortBy } from '../utils/listing.js';
import { PRIORITIES, priorityLabel } from '../utils/priority.js';
import { accountBalance, monthTotals, monthTransactions, nameById, netBalance, sumAmounts, totalsByKey } from '../utils/stats.js';
import { usePageTitle } from '../utils/usePageTitle.js';

export default function Dashboard() {
  usePageTitle('Dashboard');
  const { transactions, categories, members, accounts, settings } = useBudget();
  const [month, setMonth] = useState(currentMonth);
  const [memberId, setMemberId] = useState('all');
  const [sliceId, setSliceId] = useState(null);
  const [chartSort, setChartSort] = useState('amount');
  const [spendPriority, setSpendPriority] = useState('all');
  const skipScroll = useRef(true);
  const currency = settings.currency;
  const memberName = memberId === 'all' ? '' : nameById(members, memberId, 'Unassigned');

  const scoped = useMemo(() => monthTransactions(transactions, month).filter((item) => {
    if (memberId === 'all') return true;
    if (memberId === 'none') return !item.memberId;
    return item.memberId === memberId;
  }), [transactions, month, memberId]);
  const summary = useMemo(() => monthTotals(scoped, null), [scoped]);
  const balance = useMemo(() => netBalance(accounts, transactions), [accounts, transactions]);
  const expenses = useMemo(
    () => scoped.filter((item) => item.type === 'expense'),
    [scoped],
  );
  const householdExpenses = useMemo(
    () => monthTransactions(transactions, month).filter((item) => item.type === 'expense' && matchesPriority(item, spendPriority)),
    [transactions, month, spendPriority],
  );
  const spentByCategory = useMemo(() => totalsByKey(expenses, 'categoryId'), [expenses]);
  const spentByMember = useMemo(() => totalsByKey(householdExpenses, 'memberId'), [householdExpenses]);

  const pie = sortBy([...spentByCategory.entries()]
    .filter(([, value]) => value > 0)
    .map(([id, value]) => {
      const category = categories.find((item) => item.id === id);
      return {
        id: id || 'none',
        name: category?.name || 'Uncategorized',
        value,
        color: category?.color || '#a8a29e',
      };
    }), (entry) => (chartSort === 'name' ? entry.name : entry.value), chartSort === 'name' ? 'asc' : 'desc');

  const bars = sortBy(categories
    .filter((category) => category.type === 'expense')
    .map((category) => ({
      id: category.id,
      name: category.name,
      budget: category.monthlyLimit || 0,
      spent: spentByCategory.get(category.id) || 0,
    })), (category) => (chartSort === 'name' ? category.name : category.spent), chartSort === 'name' ? 'asc' : 'desc');

  const overBudget = categories.filter((category) => {
    if (category.type !== 'expense' || !(category.monthlyLimit > 0)) return false;
    return (spentByCategory.get(category.id) || 0) > category.monthlyLimit;
  });

  const memberRows = [
    ...members.map((member) => ({
      id: member.id,
      name: member.name,
      color: member.color,
      amount: spentByMember.get(member.id) || 0,
    })),
    ...(spentByMember.has(null)
      ? [{ id: 'none', name: 'Unassigned', color: '#a8a29e', amount: spentByMember.get(null) }]
      : []),
  ];
  const sortedMembers = sortBy(memberRows, (row) => (chartSort === 'name' ? row.name : row.amount), chartSort === 'name' ? 'asc' : 'desc');

  const latest = scoped
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const memberMax = Math.max(...memberRows.map((row) => row.amount), 0);
  const sliceName = sliceId
    ? (pie.find((entry) => entry.id === sliceId)?.name || nameById(categories, sliceId, 'Uncategorized'))
    : '';
  const priorityName = spendPriority === 'all' ? '' : priorityLabel(spendPriority === 'none' ? null : spendPriority);
  const detailExpenses = useMemo(() => {
    const matched = (sliceId
      ? expenses.filter((item) => (item.categoryId || 'none') === sliceId)
      : expenses
    ).filter((item) => matchesPriority(item, spendPriority));
    return matched.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [expenses, sliceId, spendPriority]);
  const showDetail = memberId !== 'all' || Boolean(sliceId);
  const detailTitle = memberName && sliceName
    ? `${memberName} · ${sliceName}`
    : memberName
      ? `${memberName}'s spending`
      : `${sliceName} spending`;

  useEffect(() => {
    if (skipScroll.current) {
      skipScroll.current = false;
      return;
    }
    if (memberId === 'all' && !sliceId) return;
    document.getElementById('spending-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [memberId, sliceId]);

  function chooseMember(nextId) {
    setSliceId(null);
    setMemberId(nextId);
  }

  function chooseSlice(id) {
    if (!id) return;
    setSliceId((current) => (current === id ? null : id));
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="lede">
            {memberName ? `How ${memberName} is doing in ${monthLabel(month)}.` : `How the household is doing in ${monthLabel(month)}.`}
          </p>
        </div>
        <div className="header-actions">
          <label className="field">
            <span>Member</span>
            <select value={memberId} onChange={(event) => chooseMember(event.target.value)}>
              <option value="all">Everyone</option>
              <option value="none">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sort</span>
            <select value={chartSort} onChange={(event) => setChartSort(event.target.value)}>
              <option value="amount">Amount, high to low</option>
              <option value="name">Name, A to Z</option>
            </select>
          </label>
          <MonthPicker value={month} onChange={setMonth} />
        </div>
      </header>

      <div className="stats">
        <article className="card stat">
          <p className="stat-label">Income</p>
          <p className="stat-value positive">{formatMoney(summary.income, currency)}</p>
        </article>
        <article className="card stat">
          <p className="stat-label">Expenses</p>
          <p className="stat-value negative">{formatMoney(summary.expense, currency)}</p>
        </article>
        <article className="card stat">
          <p className="stat-label">Saved</p>
          <p className="stat-value">{formatMoney(summary.saved, currency)}</p>
        </article>
        <article className="card stat">
          <p className="stat-label">Left</p>
          <p className={`stat-value ${summary.left >= 0 ? 'positive' : 'negative'}`}>
            {formatMoney(summary.left, currency)}
          </p>
        </article>
      </div>

      {(summary.saved > 0 || summary.fromFunds > 0 || summary.toFunds > 0) && (
        <p className="hint stats-note">
          Savings are not expenses. Left is income, minus bills paid from this month, minus money set aside.
          {summary.toFunds > 0 && ` ${formatMoney(summary.toFunds, currency)} of expenses was paid into a sinking fund, so it is still in net balance.`}
          {summary.fromFunds > 0 && ` ${formatMoney(summary.fromFunds, currency)} was paid from a fund, so it is in Expenses but not taken out of Left again.`}
        </p>
      )}

      <article className="card balance-panel">
        <div className="card-heading">
          <h2>Net balance</h2>
          <Link to="/funds">Sinking funds</Link>
        </div>
        <p className={`stat-value ${balance < 0 ? 'negative' : 'positive'}`}>
          {formatMoney(balance, currency)}
        </p>
        <p className="hint">The total still in sinking funds. Saves and expenses paid into a fund add to it. Spending from a fund reduces it.</p>
        {accounts.length === 0 ? (
          <p className="empty">No sinking funds yet.</p>
        ) : (
          <ul className="fund-list">
            {accounts.map((account) => {
              const balance = accountBalance(account, transactions);
              return (
                <li key={account.id}>
                  <div className="fund-row">
                    <span className="dot" style={{ background: account.color }} />
                    <span>{account.name}</span>
                    <strong className={balance < 0 ? 'negative' : ''}>{formatMoney(balance, currency)}</strong>
                  </div>
                  {account.target > 0 && (
                    <ProgressBar
                      value={Math.max(0, balance)}
                      max={account.target}
                      label={`${account.name} toward its target`}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </article>

      {overBudget.length > 0 && (
        <p className="banner warning" role="status">
          Over budget: {overBudget.map((category) => category.name).join(', ')}
        </p>
      )}

      {showDetail && (
        <article className="card spending-detail" id="spending-detail">
          <div className="card-heading">
            <h2>{detailTitle}</h2>
            {sliceId && (
              <button type="button" className="btn secondary" onClick={() => setSliceId(null)}>
                All categories
              </button>
            )}
          </div>
          <p className="hint">
            {priorityName ? `${priorityName} · ` : ''}
            {detailExpenses.length} purchase{detailExpenses.length === 1 ? '' : 's'} in {monthLabel(month)}
            {' · '}
            {formatMoney(sumAmounts(detailExpenses), currency)}
          </p>
          {detailExpenses.length === 0 ? (
            <p className="empty">No spending matches this.</p>
          ) : (
            <ul className="latest">
              {detailExpenses.map((item) => {
                const fund = item.accountId ? nameById(accounts, item.accountId, '') : '';
                const payTo = item.toAccountId ? nameById(accounts, item.toAccountId, '') : '';
                return (
                  <li key={item.id}>
                    <div>
                      <strong>
                        {nameById(categories, item.categoryId, 'Uncategorized')}
                        <span className={`pill priority-${item.priority || 'none'}`}>{priorityLabel(item.priority)}</span>
                      </strong>
                      <span>
                        {formatDate(item.date)}
                        {memberId === 'all' ? ` · ${nameById(members, item.memberId, 'Unassigned')}` : ''}
                        {item.note ? ` · ${item.note}` : ''}
                        {payTo ? ` · to ${payTo}` : ''}
                        {fund ? ` · from ${fund}` : ''}
                      </span>
                    </div>
                    <span className="amount expense">{formatSigned(item.amount, 'expense', currency)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      )}

      <div className="chart-grid">
        <article className="card">
          <h2>Spending by category</h2>
          {pie.length > 0 && <p className="hint">Select a slice to list those purchases.</p>}
          {pie.length === 0 ? (
            <p className="empty">No expenses this month yet.</p>
          ) : (
            <>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pie}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={2}
                      stroke="none"
                      style={{ cursor: 'pointer' }}
                      onClick={(entry) => chooseSlice(entry?.id || entry?.payload?.id)}
                    >
                      {pie.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={entry.color}
                          opacity={!sliceId || sliceId === entry.id ? 1 : 0.35}
                          stroke={sliceId === entry.id ? '#1c1915' : 'none'}
                          strokeWidth={sliceId === entry.id ? 2 : 0}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatMoney(value, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="legend">
                {pie.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="legend-pick"
                      aria-pressed={sliceId === entry.id}
                      onClick={() => chooseSlice(entry.id)}
                    >
                      <span className="dot" style={{ background: entry.color }} />
                      <span>{entry.name}</span>
                      <strong>{formatMoney(entry.value, currency)}</strong>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <article className="card">
          <h2>{memberName ? `Budget vs ${memberName}` : 'Budget vs actual'}</h2>
          {bars.length === 0 ? (
            <p className="empty">Add expense categories on the Budgets page.</p>
          ) : (
            <div className="chart-box" style={{ height: Math.max(240, bars.length * 44) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bars} layout="vertical" margin={{ left: 8, right: 16, top: 8, bottom: 0 }}>
                  <CartesianGrid stroke="#efe8dc" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#6f675e' }} tickFormatter={(value) => formatMoney(value, currency)} />
                  <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 12, fill: '#6f675e' }} />
                  <Tooltip formatter={(value) => formatMoney(value, currency)} />
                  <Bar dataKey="budget" name="Budget" fill="#e4d8c4" radius={[4, 4, 4, 4]} />
                  <Bar dataKey="spent" name="Spent" fill="#0f6e56" radius={[4, 4, 4, 4]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </div>

      <div className="split">
        <article className="card">
          <div className="card-heading">
            <h2>Household spending by member</h2>
            <label className="field">
              <span>Priority</span>
              <select value={spendPriority} onChange={(event) => setSpendPriority(event.target.value)}>
                <option value="all">All priorities</option>
                <option value="none">No priority</option>
                {PRIORITIES.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          </div>
          {memberRows.length === 0 ? (
            <p className="empty">Add a household member to track who spent what.</p>
          ) : (
            <ul className="member-spend">
              {sortedMembers.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="member-pick"
                    aria-pressed={memberId === row.id}
                    onClick={() => chooseMember(memberId === row.id ? 'all' : row.id)}
                  >
                    <span className="dot" style={{ background: row.color }} />
                    <span className="member-name">{row.name}</span>
                    <span className="member-bar">
                      <span style={{ width: memberMax > 0 ? `${(row.amount / memberMax) * 100}%` : '0%' }} />
                    </span>
                    <strong>{formatMoney(row.amount, currency)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="card">
          <div className="card-heading">
            <h2>Latest this month</h2>
            <Link to="/transactions">All transactions</Link>
          </div>
          {latest.length === 0 ? (
            <p className="empty">Nothing recorded in {monthLabel(month)}.</p>
          ) : (
            <ul className="latest">
              {latest.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      {item.type === 'saving'
                        ? nameById(accounts, item.accountId, 'Sinking fund')
                        : nameById(categories, item.categoryId, 'Uncategorized')}
                      <span className={`pill priority-${item.priority || 'none'}`}>{priorityLabel(item.priority)}</span>
                    </strong>
                    <span>
                      {formatDate(item.date)} · {nameById(members, item.memberId, 'Unassigned')}
                      {item.type === 'expense' && item.toAccountId ? ` · to ${nameById(accounts, item.toAccountId, 'fund')}` : ''}
                    </span>
                  </div>
                  <span className={`amount ${item.type}`}>{formatSigned(item.amount, item.type, currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}

function matchesPriority(item, priority) {
  if (priority === 'all') return true;
  if (priority === 'none') return !item.priority;
  return item.priority === priority;
}
