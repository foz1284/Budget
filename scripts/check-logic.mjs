import assert from 'node:assert/strict';
import { reducer } from '../src/store/reducer.js';
import { defaultState, normalizeState } from '../src/store/storage.js';
import { importCsv, parseStateJson, stateToJson, transactionsToCsv } from '../src/utils/importExport.js';
import { generateRecurring } from '../src/utils/recurring.js';
import { accountBalance, monthTotals, netBalance } from '../src/utils/stats.js';

let state = defaultState();
const rent = state.categories.find((category) => category.name === 'Rent');
const me = state.members[0];

state = reducer(state, {
  type: 'ADD_RECURRING',
  payload: {
    amount: 1500,
    type: 'expense',
    categoryId: rent.id,
    memberId: me.id,
    note: 'Rent',
    frequency: 'monthly',
    startDate: '2026-01-31',
    endDate: null,
  },
});
state = generateRecurring(state, '2026-04-15');
const rentDates = state.transactions.filter((item) => item.recurringId).map((item) => item.date);
assert.deepEqual(rentDates, ['2026-01-31', '2026-02-28', '2026-03-31']);
const again = generateRecurring(state, '2026-04-15');
assert.equal(again, state);

state = reducer(state, {
  type: 'ADD_RECURRING',
  payload: {
    amount: 20,
    type: 'expense',
    categoryId: rent.id,
    memberId: me.id,
    note: 'Weekly',
    frequency: 'weekly',
    startDate: '2026-11-15',
  },
});
state = generateRecurring(state, '2026-12-06');
const weekly = state.transactions.filter((item) => item.note === 'Weekly').map((item) => item.date);
assert.deepEqual(weekly, ['2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06']);

const other = reducer(state, { type: 'ADD_MEMBER', payload: { name: 'Alex', color: '#b4533a' } });
const removed = reducer(other, { type: 'DELETE_MEMBER', payload: { id: me.id } });
assert.equal(removed.members.length, 1);
assert.ok(removed.transactions.every((item) => item.memberId === removed.members[0].id));

const cleared = reducer(state, { type: 'DELETE_CATEGORY', payload: { id: rent.id } });
assert.ok(cleared.transactions.every((item) => item.categoryId === null));
assert.ok(cleared.recurring.every((item) => item.categoryId === null));

const csv = transactionsToCsv(state);
const imported = importCsv(defaultState(), csv);
assert.equal(imported.imported, state.transactions.length);
assert.ok(imported.state.categories.some((category) => category.name === 'Rent'));
assert.equal(imported.skipped, 0);

const roundTrip = parseStateJson(stateToJson(state));
assert.equal(roundTrip.transactions.length, state.transactions.length);
assert.equal(roundTrip.recurring.length, state.recurring.length);
assert.equal(roundTrip.settings.currency, 'GBP');

const messy = importCsv(defaultState(), 'date,amount,type,category,member,note\n02/31/2026,10,expense,Food,Sam,bad\n2026-12-01,12.5,income,Bonus,Sam,ok\n');
assert.equal(messy.imported, 1);
assert.equal(messy.skipped, 1);
assert.ok(messy.state.members.some((member) => member.name === 'Sam'));
assert.ok(messy.state.categories.some((category) => category.name === 'Bonus' && category.type === 'income'));

state = reducer(defaultState(), { type: 'ADD_ACCOUNT', payload: { name: 'Holiday', color: '#1d4e89', target: 500, openingBalance: 100 } });
const holiday = state.accounts[0];
state = reducer(state, {
  type: 'ADD_RECURRING',
  payload: {
    amount: 50,
    type: 'saving',
    accountId: holiday.id,
    memberId: state.members[0].id,
    note: 'Holiday pot',
    frequency: 'monthly',
    startDate: '2026-12-01',
  },
});
state = generateRecurring(state, '2026-12-06');
assert.equal(state.transactions.filter((item) => item.type === 'saving').length, 1);
assert.equal(monthTotals(state.transactions, '2026-12').expense, 0);
assert.equal(monthTotals(state.transactions, '2026-12').saved, 50);
assert.equal(accountBalance(holiday, state.transactions), 150);
assert.equal(netBalance(state.accounts, state.transactions), 150);

const transport = state.categories.find((category) => category.name === 'Transport');
state = reducer(state, {
  type: 'ADD_ACCOUNT',
  payload: { name: 'Car replacement', color: '#b4533a', target: 0, openingBalance: 0 },
});
const car = state.accounts.find((account) => account.name === 'Car replacement');
state = reducer(state, {
  type: 'ADD_RECURRING',
  payload: {
    amount: 75,
    type: 'expense',
    categoryId: transport.id,
    toAccountId: car.id,
    priority: 'mandatory',
    note: 'Car fund',
    frequency: 'monthly',
    startDate: '2026-12-06',
  },
});
state = generateRecurring(state, '2026-12-06');
const carTx = state.transactions.find((item) => item.note === 'Car fund');
assert.equal(carTx.type, 'expense');
assert.equal(carTx.toAccountId, car.id);
assert.equal(carTx.priority, 'mandatory');
assert.equal(accountBalance(car, state.transactions), 75);
assert.equal(monthTotals(state.transactions, '2026-12').expense, 75);
assert.equal(monthTotals(state.transactions, '2026-12').toFunds, 75);
const kept = normalizeState(state);
assert.equal(kept.transactions.find((item) => item.note === 'Car fund').toAccountId, car.id);
assert.equal(kept.recurring.find((item) => item.note === 'Car fund').toAccountId, car.id);
assert.equal(kept.transactions.find((item) => item.note === 'Car fund').priority, 'mandatory');

console.log('logic checks passed');
