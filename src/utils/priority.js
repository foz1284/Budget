export const PRIORITIES = [
  ['mandatory', 'Mandatory'],
  ['discretionary-committed', 'Discretionary committed'],
  ['discretionary-priority', 'Discretionary priority'],
  ['discretionary-optional', 'Discretionary optional'],
];

export function cleanPriority(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return null;
  const match = PRIORITIES.find(([key, label]) => key === raw || label.toLowerCase() === raw);
  return match ? match[0] : null;
}

export function priorityLabel(value) {
  return PRIORITIES.find(([key]) => key === value)?.[1] || 'No priority';
}

export function priorityRank(value) {
  const index = PRIORITIES.findIndex(([key]) => key === value);
  return index === -1 ? PRIORITIES.length : index;
}
