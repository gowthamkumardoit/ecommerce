"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiHelpCircle, FiX, FiTrash2, FiSend, FiSearch } from "react-icons/fi";
import {
  answerQuestion,
  deleteQuestion,
  getAllQuestions,
  rejectQuestion,
} from "@/lib/firestore-content";
import type { ProductQuestion, QuestionStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";
import { confirmDialog } from "@/components/Dialog";

const statusBadge: Record<QuestionStatus, string> = {
  pending: "badge-warning",
  answered: "badge-success",
  rejected: "badge-neutral",
};

export default function QuestionsPage() {
  const [items, setItems] = useState<(ProductQuestion & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<QuestionStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    getAllQuestions()
      .then(setItems)
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const filtered = useMemo(() => {
    return items.filter((q) => {
      if (filter !== "all" && q.status !== filter) return false;
      if (search) {
        const s = search.toLowerCase();
        if (
          !q.question.toLowerCase().includes(s) &&
          !(q.productName || "").toLowerCase().includes(s) &&
          !q.userName.toLowerCase().includes(s)
        ) return false;
      }
      return true;
    });
  }, [items, filter, search]);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 20);

  const sendAnswer = async (q: ProductQuestion & { id: string }) => {
    const text = (drafts[q.id] ?? q.answer ?? "").trim();
    if (!text) return toast.error("Answer cannot be empty");
    setBusy(q.id);
    try {
      await answerQuestion(q.id, text);
      toast.success("Answered");
      setDrafts((d) => {
        const next = { ...d };
        delete next[q.id];
        return next;
      });
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(null);
    }
  };

  const reject = async (q: ProductQuestion & { id: string }) => {
    try {
      await rejectQuestion(q.id);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const remove = async (q: ProductQuestion & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete question?",
      description: "This cannot be undone.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteQuestion(q.id);
      setItems((prev) => prev.filter((x) => x.id !== q.id));
      toast.success("Deleted");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const counts = {
    pending: items.filter((q) => q.status === "pending").length,
    answered: items.filter((q) => q.status === "answered").length,
    rejected: items.filter((q) => q.status === "rejected").length,
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiHelpCircle size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Product Q&amp;A</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              {counts.pending} pending · {counts.answered} answered · {counts.rejected} rejected
            </p>
          </div>
        </div>
      </div>

      <div className="card mb-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <input
            className="input-field pl-10"
            placeholder="Search question, product, or asker…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:max-w-[180px]"
          value={filter}
          onChange={(e) => setFilter(e.target.value as QuestionStatus | "all")}
        >
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="answered">Answered</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No questions match.</div>
      ) : (
        <div className="space-y-3">
          {paged.map((q) => {
            const draft = drafts[q.id] ?? q.answer ?? "";
            return (
              <div key={q.id} className="card space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Link href={`/products/${q.productId}`} className="font-semibold text-[var(--color-primary)] hover:underline truncate">
                        {q.productName || q.productId}
                      </Link>
                      <span className={`badge ${statusBadge[q.status]}`}>{q.status}</span>
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      {q.userName} · {formatDateTime(q.createdAt)}
                    </div>
                  </div>
                  <button
                    className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]"
                    onClick={() => remove(q)}
                    title="Delete"
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>

                <p className="text-sm whitespace-pre-wrap">{q.question}</p>

                <div>
                  <label className="label">Answer</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    value={draft}
                    onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
                    placeholder="Your reply (will be visible on the product page)"
                  />
                  {q.answer && q.answeredBy && (
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                      Answered by {q.answeredBy} on {formatDateTime(q.answeredAt)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary" onClick={() => sendAnswer(q)} disabled={busy === q.id}>
                    <FiSend size={14} /> {busy === q.id ? "Sending…" : q.answer ? "Update Answer" : "Send Answer"}
                  </button>
                  {q.status !== "rejected" && (
                    <button className="btn-outline" onClick={() => reject(q)}>
                      <FiX size={14} /> Reject
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <Pagination
            page={page} totalPages={totalPages} total={total} pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={setPageSize}
          />
        </div>
      )}
    </div>
  );
}
