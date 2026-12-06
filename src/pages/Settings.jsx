import { useRef, useState } from 'react';
import { useBudget } from '../store/BudgetContext.jsx';
import {
  downloadText,
  exportFilename,
  importCsv,
  parseStateJson,
  snapshotState,
  stateToJson,
  transactionsToCsv,
} from '../utils/importExport.js';
import { usePageTitle } from '../utils/usePageTitle.js';

const CURRENCIES = [
  ['GBP', 'British pound'],
  ['EUR', 'Euro'],
  ['USD', 'US dollar'],
  ['CAD', 'Canadian dollar'],
  ['AUD', 'Australian dollar'],
  ['JPY', 'Japanese yen'],
  ['NZD', 'New Zealand dollar'],
  ['CHF', 'Swiss franc'],
];

export default function Settings() {
  usePageTitle('Settings');
  const budget = useBudget();
  const { settings, setCurrency, replaceState, reset } = budget;
  const [message, setMessage] = useState(null);
  const jsonRef = useRef(null);
  const csvRef = useRef(null);
  const currency = settings.currency;
  const options = CURRENCIES.some(([code]) => code === currency)
    ? CURRENCIES
    : [[currency, currency], ...CURRENCIES];

  function data() {
    return snapshotState(budget);
  }

  function exportJson() {
    downloadText(exportFilename('json'), stateToJson(data()), 'application/json');
    setMessage({ type: 'ok', text: 'Downloaded a JSON backup of everything in this budget.' });
  }

  function exportCsv() {
    const count = budget.transactions.length;
    downloadText(exportFilename('csv'), transactionsToCsv(data()), 'text/csv;charset=utf-8');
    setMessage({ type: 'ok', text: `Downloaded ${count} transaction${count === 1 ? '' : 's'} as CSV.` });
  }

  async function onJsonFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = parseStateJson(await file.text());
      if (!window.confirm('Replace all budget data with this backup?')) return;
      replaceState(next);
      setMessage({ type: 'ok', text: 'Backup restored.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not import that file.' });
    }
  }

  async function onCsvFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const result = importCsv(data(), await file.text());
      replaceState(result.state);
      const skipped = result.skipped ? ` Skipped ${result.skipped} invalid row${result.skipped === 1 ? '' : 's'}.` : '';
      setMessage({
        type: 'ok',
        text: `Imported ${result.imported} transaction${result.imported === 1 ? '' : 's'}.${skipped}`,
      });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not import that file.' });
    }
  }

  function erase() {
    if (window.confirm('Erase all household budget data stored in this browser?')) {
      reset();
      setMessage({ type: 'ok', text: 'Data reset to the starting categories and one member.' });
    }
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="lede">Currency, backups, and a fresh start. Data stays in this browser until you clear it.</p>
        </div>
      </header>

      {message && (
        <p className={`banner ${message.type === 'error' ? 'error' : ''}`} role="status">{message.text}</p>
      )}

      <div className="settings-grid">
        <article className="card">
          <h2>Currency</h2>
          <p className="muted">Used for every amount in the app. Existing numbers are not converted.</p>
          <label className="field">
            <span>Currency</span>
            <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
              {options.map(([code, label]) => (
                <option key={code} value={code}>{code} — {label}</option>
              ))}
            </select>
          </label>
        </article>

        <article className="card">
          <h2>Export</h2>
          <p className="muted">JSON includes members, categories, transactions, and recurring items. CSV is transactions only.</p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={exportJson}>Export JSON</button>
            <button type="button" className="btn secondary" onClick={exportCsv}>Export CSV</button>
          </div>
        </article>

        <article className="card">
          <h2>Import</h2>
          <p className="muted">JSON replaces everything. CSV adds transactions and creates any missing categories or members by name.</p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={() => jsonRef.current?.click()}>Import JSON</button>
            <button type="button" className="btn secondary" onClick={() => csvRef.current?.click()}>Import CSV</button>
          </div>
          <input ref={jsonRef} className="file-input" type="file" accept="application/json,.json" onChange={onJsonFile} />
          <input ref={csvRef} className="file-input" type="file" accept="text/csv,.csv" onChange={onCsvFile} />
        </article>

        <article className="card">
          <h2>Reset</h2>
          <p className="muted">Clears transactions, recurring items, and custom categories, then restores the starter set.</p>
          <button type="button" className="btn danger" onClick={erase}>Erase all data</button>
        </article>
      </div>
    </section>
  );
}
