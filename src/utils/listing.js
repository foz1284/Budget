export function inAmountRange(amount, min, max) {
  const low = min === '' || min == null ? null : Number(min);
  const high = max === '' || max == null ? null : Number(max);
  if (low != null && Number.isFinite(low) && amount < low) return false;
  if (high != null && Number.isFinite(high) && amount > high) return false;
  return true;
}

export function textIncludes(query, ...parts) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  return parts.join(' ').toLowerCase().includes(needle);
}

export function sortBy(items, valueOf, direction = 'asc') {
  const factor = direction === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    let result = 0;
    if (typeof left === 'number' && typeof right === 'number') result = left - right;
    else result = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
    if (result === 0) result = String(a.id).localeCompare(String(b.id));
    return result * factor;
  });
}

export function groupItems(items, groupOf) {
  if (!groupOf) return [{ id: 'all', label: '', items }];
  const groups = new Map();
  for (const item of items) {
    const group = groupOf(item);
    if (!groups.has(group.id)) groups.set(group.id, { id: group.id, label: group.label, items: [] });
    groups.get(group.id).items.push(item);
  }
  return [...groups.values()];
}

export function parseSort(value) {
  const splitAt = value.lastIndexOf('-');
  return {
    field: value.slice(0, splitAt),
    direction: value.slice(splitAt + 1) === 'asc' ? 'asc' : 'desc',
  };
}
