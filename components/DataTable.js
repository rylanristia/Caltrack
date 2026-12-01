'use client';
import { useEffect, useMemo, useState } from 'react';

/**
 * Simple client-side data table: sortable headers + pagination.
 *
 * columns: [{
 *   key, label,
 *   value?: row => sortable value (omit to make the column unsortable),
 *   render?: row => node (defaults to row[key]),
 *   align?: 'left' | 'right', className?: string (e.g. 'hide-sm'), width?: css width
 * }]
 * resetKey: changes → back to page 1 (pass the search/filter state)
 */
export default function DataTable({
  rows, columns, rowKey = r => r.id,
  initialSort = null, pageSizes = [10, 25, 50], defaultPageSize = 10,
  empty = 'Tidak ada data.',
  resetKey = '', // change this (e.g. search/filter text) to jump back to page 1
}) {
  const [sort, setSort] = useState(initialSort); // { key, dir: 'asc' | 'desc' }
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const col = sort && columns.find(c => c.key === sort.key);
    if (!col?.value) return rows;
    const dir = sort.dir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      const x = col.value(a), y = col.value(b);
      const cmp = typeof x === 'string' ? x.localeCompare(y, 'id', { sensitivity: 'base' }) : x - y;
      return cmp * dir;
    });
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  // Back to page 1 when the search/filter or page size changes. Edits & deletes
  // keep the current page (it's clamped below if the last page disappears).
  useEffect(() => { setPage(1); }, [resetKey, pageSize]);
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const visible = sorted.slice(start, start + pageSize);

  function toggleSort(col) {
    if (!col.value) return;
    setSort(s => (s?.key === col.key
      ? { key: col.key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
      // numbers start high → low, text starts A → Z
      : { key: col.key, dir: typeof col.value(rows[0] ?? {}) === 'number' ? 'desc' : 'asc' }));
  }

  return (
    <div className="dt">
      <div className="dt-scroll">
        <table className="dt-table">
          <thead>
            <tr>
              {columns.map(c => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} className={[c.className, c.align === 'right' && 'right', c.value && 'sortable', active && 'active'].filter(Boolean).join(' ')}
                    style={c.width ? { width: c.width } : undefined}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.value ? (
                      <button type="button" onClick={() => toggleSort(c)}>
                        {c.label}<span className="dt-arrow">{active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
                      </button>
                    ) : c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length ? visible.map(row => (
              <tr key={rowKey(row)}>
                {columns.map(c => (
                  <td key={c.key} className={[c.className, c.align === 'right' && 'right'].filter(Boolean).join(' ')}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            )) : (
              <tr><td className="dt-empty" colSpan={columns.length}>{empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="dt-foot">
        <span className="muted small">
          {sorted.length ? `Menampilkan ${start + 1}–${start + visible.length} dari ${sorted.length}` : '0 data'}
        </span>
        <label className="dt-size muted small">
          Baris
          <select value={pageSize} onChange={e => setPageSize(+e.target.value)}>
            {pageSizes.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <Pager page={current} pages={pages} onChange={setPage} />
      </div>
    </div>
  );
}

function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  // 1 … 4 5 [6] 7 8 … 12
  const nums = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums.at(-1) !== '…') nums.push('…');
  }
  return (
    <nav className="dt-pager" aria-label="Halaman">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Sebelumnya">‹</button>
      {nums.map((n, i) => n === '…'
        ? <span key={'e' + i} className="dt-ellipsis">…</span>
        : <button type="button" key={n} className={n === page ? 'active' : ''} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>)}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page === pages} aria-label="Berikutnya">›</button>
    </nav>
  );
}
