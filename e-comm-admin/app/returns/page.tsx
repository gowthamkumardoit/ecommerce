"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiRotateCcw } from "react-icons/fi";
import { getAllReturns, updateReturn } from "@/lib/firestore-content";
import type { Return, ReturnStatus } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

const STATUS_BADGE: Record<ReturnStatus, string> = {
  requested: "badge-warning",
  approved: "badge-info",
  rejected: "badge-danger",
  received: "badge-info",
  refunded: "badge-success",
  cancelled: "badge-neutral",
};

const STATUSES: ReturnStatus[] = ["requested", "approved", "rejected", "received", "refunded", "cancelled"];

export default function ReturnsPage() {
  const [returns, setReturns] = useState<(Return & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"" | ReturnStatus>("");

  useEffect(() => {
    getAllReturns().then(setReturns).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => (filter ? returns.filter((r) => r.status === filter) : returns), [returns, filter]);
  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 20);

  const changeStatus = async (r: Return & { id: string }, status: ReturnStatus) => {
    try {
      await updateReturn(r.id, { status });
      setReturns((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
      toast.success(`Marked ${status}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FiRotateCcw size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Returns</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{returns.length} requests</p>
          </div>
        </div>
        <select className="input-field sm:max-w-[180px]" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No returns.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Request</th>
                  <th className="table-th">Order</th>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Items</th>
                  <th className="table-th">Refund</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => (
                  <tr key={r.id}>
                    <td className="table-td font-mono text-xs">#{r.id.slice(0, 8)}</td>
                    <td className="table-td">
                      <Link href={`/orders/${r.orderId}`} className="text-[var(--color-primary)] hover:underline">
                        #{r.orderId.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="table-td">{r.customerEmail || r.userId.slice(0, 10)}</td>
                    <td className="table-td">{r.items?.length || 0}</td>
                    <td className="table-td font-medium">{formatINR(r.refundAmount || 0)}</td>
                    <td className="table-td text-[var(--color-text-secondary)]">{formatDateTime(r.createdAt)}</td>
                    <td className="table-td">
                      <select
                        className={`badge ${STATUS_BADGE[r.status]} !border-transparent cursor-pointer`}
                        value={r.status}
                        onChange={(e) => changeStatus(r, e.target.value as ReturnStatus)}
                      >
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={page} totalPages={totalPages} total={total} pageSize={pageSize}
              onPageChange={setPage} onPageSizeChange={setPageSize}
            />
          </div>
        )}
      </div>
    </div>
  );
}
