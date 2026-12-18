export const DEFAULT_APP_ORDER = [
  'messages', 'contacts', 'gallery', 'music',
  'wallet', 'store', 'games', 'settings',
  'phone', 'notes', 'calendar'
];

export function normalizeAppOrder(saved, available = DEFAULT_APP_ORDER) {
  const source = Array.isArray(saved) ? saved : [];
  const valid = source.filter((key, index) =>
    available.includes(key) && source.indexOf(key) === index
  );
  return [...valid, ...available.filter(key => !valid.includes(key))];
}

export function moveApp(order, draggedKey, targetKey) {
  const next = [...order];
  const from = next.indexOf(draggedKey);
  const to = next.indexOf(targetKey);
  if (from < 0 || to < 0 || from === to) return next;
  next.splice(from, 1);
  next.splice(next.indexOf(targetKey), 0, draggedKey);
  return next;
}

export function splitAppPages(order, pageSize = 8) {
  const pages = [];
  for (let index = 0; index < order.length; index += pageSize) {
    pages.push(order.slice(index, index + pageSize));
  }
  return pages;
}
