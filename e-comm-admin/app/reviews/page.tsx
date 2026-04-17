"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiCheck, FiX, FiTrash2, FiStar, FiMessageCircle } from "react-icons/fi";
import { deleteReview, getAllReviews, setReviewReply, updateReviewStatus } from "@/lib/firestore";
import type { Review } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";
import { confirmDialog } from "@/components/Dialog";

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<(Review & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"" | "pending" | "approved" | "rejected">("");
  const [replyId, setReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    getAllReviews()
      .then(setReviews)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!filter) return reviews;
    return reviews.filter((r) => (r.status || "pending") === filter);
  }, [reviews, filter]);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 10);

  const setStatus = async (id: string, status: "pending" | "approved" | "rejected") => {
    try {
      await updateReviewStatus(id, status);
      setReviews((p) => p.map((r) => (r.id === id ? { ...r, status } : r)));
      toast.success(`Marked ${status}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const saveReply = async (id: string) => {
    await setReviewReply(id, replyText.trim());
    setReviews((p) => p.map((r) => (r.id === id ? { ...r, adminReply: replyText.trim() } : r)));
    setReplyId(null); setReplyText("");
    toast.success("Reply saved");
  };

  const remove = async (id: string) => {
    const ok = await confirmDialog({
      title: "Delete review?",
      description: "This cannot be undone. Consider rejecting instead to keep a record.",
      tone: "danger",
      confirmLabel: "Delete permanently",
    });
    if (!ok) return;
    await deleteReview(id);
    setReviews((p) => p.filter((r) => r.id !== id));
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Reviews</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Moderate customer reviews</p>
        </div>
        <select className="input-field sm:max-w-[200px]" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No reviews.</div>
      ) : (
        <div className="space-y-3">
          {paged.map((r) => {
            const status = r.status || "pending";
            return (
              <div key={r.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{r.userName || "Anonymous"}</span>
                      <span className="flex">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <FiStar key={i} size={14} className={i <= r.rating ? "fill-[var(--color-secondary)] text-[var(--color-secondary)]" : "text-[var(--color-border)]"} />
                        ))}
                      </span>
                      <span className={`badge ${status === "approved" ? "badge-success" : status === "rejected" ? "badge-danger" : "badge-warning"}`}>{status}</span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                      Product: <code>{r.productId}</code> · {formatDateTime(r.createdAt)}
                    </p>
                    <p className="mt-2 text-sm">{r.comment}</p>
                    {(r.images?.length || r.video) && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {r.images?.map((url, i) => (
                          <a key={i} href={url} target="_blank" rel="noopener noreferrer"
                             className="w-16 h-16 rounded-md border border-[var(--color-border)] overflow-hidden hover:border-[var(--color-primary)]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" className="w-full h-full object-cover" />
                          </a>
                        ))}
                        {r.video && (
                          <video src={r.video} controls className="w-28 h-16 rounded-md border border-[var(--color-border)] bg-black object-cover" preload="metadata" />
                        )}
                      </div>
                    )}
                    {r.adminReply && (
                      <div className="mt-2 pl-3 border-l-2 border-[var(--color-primary)] text-sm">
                        <span className="text-xs uppercase tracking-wider text-[var(--color-primary)]">Store reply</span>
                        <p>{r.adminReply}</p>
                      </div>
                    )}
                    {replyId === r.id && (
                      <div className="mt-2 flex gap-2">
                        <input className="input-field flex-1" value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Your reply…" />
                        <button className="btn-primary" onClick={() => saveReply(r.id)}>Save</button>
                        <button className="btn-outline" onClick={() => { setReplyId(null); setReplyText(""); }}>Cancel</button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 shrink-0">
                    {status !== "approved" && <button className="btn-outline !px-3" title="Approve" onClick={() => setStatus(r.id, "approved")}><FiCheck size={14} /></button>}
                    {status !== "rejected" && <button className="btn-outline !px-3" title="Reject" onClick={() => setStatus(r.id, "rejected")}><FiX size={14} /></button>}
                    <button className="btn-outline !px-3" title="Reply" onClick={() => { setReplyId(r.id); setReplyText(r.adminReply || ""); }}><FiMessageCircle size={14} /></button>
                    <button className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(r.id)}><FiTrash2 size={14} /></button>
                  </div>
                </div>
              </div>
            );
          })}
          {total > 0 && (
            <div className="card p-0 overflow-hidden">
              <Pagination
                page={page} totalPages={totalPages} total={total} pageSize={pageSize}
                onPageChange={setPage} onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
