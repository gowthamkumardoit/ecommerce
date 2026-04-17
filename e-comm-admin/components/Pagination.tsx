"use client";

import { useEffect, useMemo, useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

export function usePagination<T>(items: T[], initialPageSize = 20) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);

  // Reset to page 1 when items change (e.g. filter applied)
  const itemCount = items.length;
  useEffect(() => { setPage(1); }, [itemCount]);

  // Wrap setPageSize to also reset page synchronously
  const setPageSize = (size: number) => {
    setPageSizeRaw(size);
    setPage(1);
  };

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);

  const paged = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize]
  );

  return { page: safePage, setPage, pageSize, setPageSize, totalPages, total, paged };
}

interface Props {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange?: (s: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export default function Pagination({
  page, totalPages, total, pageSize,
  onPageChange, onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  className = "",
}: Props) {
  if (total === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  // Page number buttons — show up to 5 around the current page
  const pages: (number | "…")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("…");
    const from = Math.max(2, page - 1);
    const to = Math.min(totalPages - 1, page + 1);
    for (let i = from; i <= to; i++) pages.push(i);
    if (page < totalPages - 2) pages.push("…");
    pages.push(totalPages);
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[var(--color-border)] text-sm ${className}`}>
      <div className="flex items-center gap-3 text-[var(--color-text-secondary)]">
        <span>
          <strong className="text-[var(--color-text-primary)]">{start.toLocaleString()}–{end.toLocaleString()}</strong> of{" "}
          <strong className="text-[var(--color-text-primary)]">{total.toLocaleString()}</strong>
        </span>
        {onPageSizeChange && (
          <label className="flex items-center gap-2 text-xs">
            Rows per page:
            <select
              className="input-field !min-h-0 !py-1 !px-2 !w-auto"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {pageSizeOptions.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          className="p-1.5 rounded border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-surface)]"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous"
        ><FiChevronLeft size={14} /></button>

        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="px-2 text-[var(--color-text-secondary)]">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] h-8 px-2 rounded border text-sm ${
                p === page
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white font-semibold"
                  : "border-[var(--color-border)] hover:bg-[var(--color-surface)]"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          className="p-1.5 rounded border border-[var(--color-border)] disabled:opacity-40 hover:bg-[var(--color-surface)]"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next"
        ><FiChevronRight size={14} /></button>
      </div>
    </div>
  );
}
