"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiSearch, FiAlertCircle } from "react-icons/fi";
import { getSearchQueries } from "@/lib/firestore";
import type { SearchQuery } from "@/lib/types";
import Pagination, { usePagination } from "@/components/Pagination";

export default function SearchTermsPage() {
  const [queries, setQueries] = useState<(SearchQuery & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSearchQueries(1000).then(setQueries).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<string, { count: number; totalResults: number; zeroResults: number }>();
    for (const q of queries) {
      const key = q.query.toLowerCase().trim();
      if (!key) continue;
      const prev = map.get(key) || { count: 0, totalResults: 0, zeroResults: 0 };
      map.set(key, {
        count: prev.count + 1,
        totalResults: prev.totalResults + (q.resultCount || 0),
        zeroResults: prev.zeroResults + (q.resultCount === 0 ? 1 : 0),
      });
    }
    return Array.from(map.entries())
      .map(([term, s]) => ({ term, ...s }))
      .sort((a, b) => b.count - a.count);
  }, [queries]);

  const zeroTerms = grouped.filter((g) => g.zeroResults > 0);

  const topP = usePagination(grouped, 25);
  const zeroP = usePagination(zeroTerms, 25);

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiSearch size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Search Terms</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">What customers are searching for</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : queries.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">
          No searches logged yet. Your storefront needs to log queries to <code>search_queries</code> collection.
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card p-0 overflow-hidden">
            <div className="p-4 border-b border-[var(--color-border)] font-semibold">Top Terms</div>
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Term</th>
                  <th className="table-th">Searches</th>
                  <th className="table-th">Avg results</th>
                </tr>
              </thead>
              <tbody>
                {topP.paged.map((g) => (
                  <tr key={g.term}>
                    <td className="table-td">{g.term}</td>
                    <td className="table-td">{g.count}</td>
                    <td className="table-td">{(g.totalResults / g.count).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={topP.page} totalPages={topP.totalPages} total={topP.total} pageSize={topP.pageSize}
              onPageChange={topP.setPage} onPageSizeChange={topP.setPageSize}
            />
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="p-4 border-b border-[var(--color-border)] font-semibold flex items-center gap-2">
              <FiAlertCircle style={{ color: "var(--color-warning)" }} />
              Zero-Result Terms (catalog gaps)
            </div>
            {zeroTerms.length === 0 ? (
              <div className="p-4 text-sm text-[var(--color-text-secondary)]">No gaps — every search found products.</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-th">Term</th>
                    <th className="table-th">Zero-result searches</th>
                  </tr>
                </thead>
                <tbody>
                  {zeroP.paged.map((g) => (
                    <tr key={g.term}>
                      <td className="table-td">{g.term}</td>
                      <td className="table-td font-medium text-[var(--color-warning)]">{g.zeroResults}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {zeroP.total > 0 && (
              <Pagination
                page={zeroP.page} totalPages={zeroP.totalPages} total={zeroP.total} pageSize={zeroP.pageSize}
                onPageChange={zeroP.setPage} onPageSizeChange={zeroP.setPageSize}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
