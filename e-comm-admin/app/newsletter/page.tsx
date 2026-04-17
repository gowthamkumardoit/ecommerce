"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiMail, FiTrash2, FiDownload } from "react-icons/fi";
import { deleteNewsletterSubscriber, getNewsletterSubscribers } from "@/lib/firestore";
import type { NewsletterSubscriber } from "@/lib/types";
import { formatDate } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";
import { confirmDialog } from "@/components/Dialog";

export default function NewsletterPage() {
  const [subs, setSubs] = useState<(NewsletterSubscriber & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getNewsletterSubscribers().then(setSubs).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(subs, 25);

  const remove = async (id: string) => {
    const ok = await confirmDialog({
      title: "Unsubscribe this email?",
      description: "They won't receive any future newsletters.",
      tone: "warning",
      confirmLabel: "Unsubscribe",
    });
    if (!ok) return;
    await deleteNewsletterSubscriber(id);
    setSubs((p) => p.filter((s) => s.id !== id));
  };

  const exportCsv = () => {
    const csv = "email,source,createdAt\n" + subs.map((s) => `${s.email},${s.source || ""},${formatDate(s.createdAt)}`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiMail size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Newsletter</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{subs.length} subscribers</p>
          </div>
        </div>
        {subs.length > 0 && <button className="btn-outline" onClick={exportCsv}><FiDownload /> Export CSV</button>}
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : subs.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No subscribers yet.</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Email</th>
                <th className="table-th">Source</th>
                <th className="table-th">Subscribed</th>
                <th className="table-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((s) => (
                <tr key={s.id}>
                  <td className="table-td font-medium">{s.email}</td>
                  <td className="table-td text-[var(--color-text-secondary)]">{s.source || "—"}</td>
                  <td className="table-td text-[var(--color-text-secondary)]">{formatDate(s.createdAt)}</td>
                  <td className="table-td text-right">
                    <button className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(s.id)}>
                      <FiTrash2 size={14} />
                    </button>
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
