import React, { useMemo, useState } from 'react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading: boolean;
  emptyText: string;
  onRowClick?: (row: T) => void;
  totalRows: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  emptyText,
  onRowClick,
  totalRows,
  page,
  pageSize,
  onPageChange,
}: DataTableProps<T>): React.ReactElement {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return rows;
    const getVal = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va;
      }
      return sortAsc
        ? String(va).localeCompare(String(vb), 'id-ID')
        : String(vb).localeCompare(String(va), 'id-ID');
    });
  }, [rows, columns, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));

  const handleHeaderClick = (col: DataTableColumn<T>) => {
    if (!col.sortValue) return;
    if (sortKey === col.key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(col.key);
      setSortAsc(true);
    }
  };

  return (
    <div className="bg-white border border-[#E1E8F5] rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E1E8F5] text-xs font-bold text-[#5B6B8C]">
              {columns.map((col) => {
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                const isSortable = Boolean(col.sortValue);
                return (
                  <th
                    key={col.key}
                    onClick={() => handleHeaderClick(col)}
                    className={`py-3 px-4 select-none whitespace-nowrap ${alignClass} ${
                      isSortable ? 'cursor-pointer hover:text-[#12213F]' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.header}
                      {isSortable && sortKey === col.key && (
                        <span>{sortAsc ? '↑' : '↓'}</span>
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E8F5] text-sm text-[#12213F]">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-10 px-4 text-center text-[#5B6B8C]"
                >
                  Memuat data tabel...
                </td>
              </tr>
            ) : sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="py-10 px-4 text-center text-[#5B6B8C]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={() => onRowClick?.(row)}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-blue-50/50' : ''
                  }`}
                >
                  {columns.map((col) => {
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    return (
                      <td key={col.key} className={`py-3 px-4 ${alignClass}`}>
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#F8FAFC] border-t border-[#E1E8F5] text-xs text-[#5B6B8C] tabular-nums">
        <div>
          Menampilkan halaman <strong className="text-[#12213F]">{page}</strong>{' '}
          dari <strong className="text-[#12213F]">{totalPages}</strong> (
          {totalRows} total data)
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="btn-secondary min-h-10 px-3 py-1.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            ← Sebelumnya
          </button>
          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="btn-secondary min-h-10 px-3 py-1.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
}
