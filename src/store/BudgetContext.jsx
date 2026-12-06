import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { generateRecurring } from '../utils/recurring.js';
import { reducer } from './reducer.js';
import { loadState, saveState } from './storage.js';

const BudgetContext = createContext(null);

function rootReducer(state, action) {
  return generateRecurring(reducer(state, action));
}

export function BudgetProvider({ children }) {
  const [state, dispatch] = useReducer(rootReducer, null, () => generateRecurring(loadState()));

  useEffect(() => {
    saveState(state);
  }, [state]);

  const api = useMemo(() => ({
    ...state,
    addMember: (payload) => dispatch({ type: 'ADD_MEMBER', payload }),
    updateMember: (payload) => dispatch({ type: 'UPDATE_MEMBER', payload }),
    deleteMember: (id) => dispatch({ type: 'DELETE_MEMBER', payload: { id } }),
    addCategory: (payload) => dispatch({ type: 'ADD_CATEGORY', payload }),
    updateCategory: (payload) => dispatch({ type: 'UPDATE_CATEGORY', payload }),
    deleteCategory: (id) => dispatch({ type: 'DELETE_CATEGORY', payload: { id } }),
    addAccount: (payload) => dispatch({ type: 'ADD_ACCOUNT', payload }),
    updateAccount: (payload) => dispatch({ type: 'UPDATE_ACCOUNT', payload }),
    deleteAccount: (id) => dispatch({ type: 'DELETE_ACCOUNT', payload: { id } }),
    addTransaction: (payload) => dispatch({ type: 'ADD_TRANSACTION', payload }),
    updateTransaction: (payload) => dispatch({ type: 'UPDATE_TRANSACTION', payload }),
    deleteTransaction: (id) => dispatch({ type: 'DELETE_TRANSACTION', payload: { id } }),
    deleteAllTransactions: () => dispatch({ type: 'DELETE_ALL_TRANSACTIONS' }),
    addRecurring: (payload) => dispatch({ type: 'ADD_RECURRING', payload }),
    updateRecurring: (payload) => dispatch({ type: 'UPDATE_RECURRING', payload }),
    deleteRecurring: (id) => dispatch({ type: 'DELETE_RECURRING', payload: { id } }),
    generateMonth: (month) => dispatch({ type: 'GENERATE_MONTH', payload: { month } }),
    setCurrency: (currency) => dispatch({ type: 'SET_CURRENCY', payload: { currency } }),
    replaceState: (payload) => dispatch({ type: 'REPLACE_STATE', payload }),
    reset: () => dispatch({ type: 'RESET' }),
  }), [state]);

  return <BudgetContext.Provider value={api}>{children}</BudgetContext.Provider>;
}

export function useBudget() {
  const value = useContext(BudgetContext);
  if (!value) throw new Error('useBudget must be used within BudgetProvider');
  return value;
}
