"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiActivity } from "react-icons/fi";
import { getAuditLogs } from "@/lib/firestore";
import type { AuditLog } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

export default function AuditPage() {
  const [logs, setLogs] = useState<(AuditLog & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAuditLogs(500).then(setLogs).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(logs, 25);

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiActivity size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Audit Log</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Most recent 500 admin actions</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : logs.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No activity logged yet.</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">When</th>
                <th className="table-th">Actor</th>
                <th className="table-th">Action</th>
                <th className="table-th">Target</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((l) => (
                <tr key={l.id}>
                  <td className="table-td text-[var(--color-text-secondary)] whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td className="table-td">{l.actorEmail}</td>
                  <td className="table-td"><code className="text-xs">{l.action}</code></td>
                  <td className="table-td text-[var(--color-text-secondary)]">
                    {l.target || "—"}{l.targetId ? ` / ${l.targetId.slice(0, 10)}` : ""}
                    {l.metadata && <span className="ml-2 text-xs">{JSON.stringify(l.metadata)}</span>}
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
  );
}
