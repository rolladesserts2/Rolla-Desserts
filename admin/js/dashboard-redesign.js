/**
 * ROLLA DESSERTS — dashboard restyle helper.
 *
 * One job: copy each table's column header onto its cells as `data-label`, so
 * css/dashboard-redesign.css can turn a table into labelled stacked cards on
 * a phone. It adds no data, hides nothing and changes no behaviour.
 */

const VIEW_ID = 'adminView';
const TABLE_SELECTOR = 'table.admin-table';

function cleanText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function labelTable(table) {
  const headRow = table.querySelector('thead tr:last-child');
  if (!headRow) return;

  const heads = Array.from(headRow.children).map((cell) => cleanText(cell.textContent));
  if (!heads.length) return;

  const rows = table.querySelectorAll('tbody tr');
  for (const row of rows) {
    Array.from(row.children).forEach((cell, index) => {
      if (cell.tagName !== 'TD') return;
      const label = heads[index] || '';
      if (cell.getAttribute('data-label') !== label) {
        cell.setAttribute('data-label', label);
      }
    });
  }
}

function labelAll(root = document) {
  root.querySelectorAll(TABLE_SELECTOR).forEach(labelTable);
}

export function startDashboardRedesign() {
  labelAll();

  const view = document.getElementById(VIEW_ID);
  if (!view || typeof MutationObserver !== 'function') return;

  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      labelAll(view);
    });
  });
  observer.observe(view, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startDashboardRedesign, { once: true });
} else {
  startDashboardRedesign();
}
