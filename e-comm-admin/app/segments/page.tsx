"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2, FiSave, FiX, FiFilter, FiDownload } from "react-icons/fi";
import {
  createSegment,
  deleteSegment,
  getAllOrders,
  getAllUsers,
  getSegments,
} from "@/lib/firestore";
import type { Order, Segment, UserProfile } from "@/lib/types";
import { formatINR, formatDate } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

type Draft = {
  name: string;
  description: string;
  minSpent: string;
  maxSpent: string;
  minOrders: string;
  maxOrders: string;
  boughtCategory: string;
};
const empty: Draft = { name: "", description: "", minSpent: "", maxSpent: "", minOrders: "", maxOrders: "", boughtCategory: "" };

export default function SegmentsPage() {
  const [segments, setSegments] = useState<(Segment & { id: string })[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(empty);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getSegments(), getAllUsers(), getAllOrders()])
      .then(([s, u, o]) => { setSegments(s); setUsers(u); setOrders(o); })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const userStats = useMemo(() => {
    const map = new Map<string, { spent: number; count: number; categories: Set<string> }>();
    for (const o of orders) {
      if (o.paymentStatus !== "paid") continue;
      const prev = map.get(o.userId) || { spent: 0, count: 0, categories: new Set<string>() };
      prev.spent += o.total || 0;
      prev.count += 1;
      // We don't have category on cart items, skip for now
      map.set(o.userId, prev);
    }
    return map;
  }, [orders]);

  const applyFilter = (filter: Segment["filter"]): UserProfile[] => {
    return users.filter((u) => {
      const s = userStats.get(u.uid) || { spent: 0, count: 0, categories: new Set<string>() };
      if (filter.minSpent !== undefined && s.spent < filter.minSpent) return false;
      if (filter.maxSpent !== undefined && s.spent > filter.maxSpent) return false;
      if (filter.minOrders !== undefined && s.count < filter.minOrders) return false;
      if (filter.maxOrders !== undefined && s.count > filter.maxOrders) return false;
      return true;
    });
  };

  const save = async () => {
    if (!draft.name.trim()) return toast.error("Name required");
    const filter: Segment["filter"] = {};
    if (draft.minSpent) filter.minSpent = Number(draft.minSpent);
    if (draft.maxSpent) filter.maxSpent = Number(draft.maxSpent);
    if (draft.minOrders) filter.minOrders = Number(draft.minOrders);
    if (draft.maxOrders) filter.maxOrders = Number(draft.maxOrders);
    if (draft.boughtCategory) filter.boughtCategory = draft.boughtCategory.trim();
    try {
      await createSegment({ name: draft.name.trim(), description: draft.description.trim(), filter });
      toast.success("Segment saved");
      setDraft(empty); setOpen(false);
      setLoading(true);
      setSegments(await getSegments());
      setLoading(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const remove = async (id: string) => {
    const ok = await confirmDialog({
      title: "Delete segment?",
      description: "The saved filter will be removed.",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteSegment(id);
    setSegments((p) => p.filter((s) => s.id !== id));
  };

  const exportCsv = (seg: Segment) => {
    const matched = applyFilter(seg.filter);
    const csv = "email,displayName,phone,orders,spent\n" +
      matched.map((u) => {
        const s = userStats.get(u.uid) || { spent: 0, count: 0 };
        return `${u.email || ""},${u.displayName || ""},${u.phone || ""},${s.count},${s.spent}`;
      }).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `segment-${seg.name.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FiFilter size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Customer Segments</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">Saved customer filters for campaigns</p>
          </div>
        </div>
        {!open && <button className="btn-primary" onClick={() => setOpen(true)}><FiPlus /> New Segment</button>}
      </div>

      {open && (
        <div className="card mb-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Name *</label>
              <input className="input-field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="VIP customers" />
            </div>
            <div>
              <label className="label">Description</label>
              <input className="input-field" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </div>
            <div>
              <label className="label">Min spent (₹)</label>
              <input type="number" className="input-field" value={draft.minSpent} onChange={(e) => setDraft({ ...draft, minSpent: e.target.value })} />
            </div>
            <div>
              <label className="label">Max spent (₹)</label>
              <input type="number" className="input-field" value={draft.maxSpent} onChange={(e) => setDraft({ ...draft, maxSpent: e.target.value })} />
            </div>
            <div>
              <label className="label">Min orders</label>
              <input type="number" className="input-field" value={draft.minOrders} onChange={(e) => setDraft({ ...draft, minOrders: e.target.value })} />
            </div>
            <div>
              <label className="label">Max orders</label>
              <input type="number" className="input-field" value={draft.maxOrders} onChange={(e) => setDraft({ ...draft, maxOrders: e.target.value })} />
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save}><FiSave /> Save</button>
            <button className="btn-outline" onClick={() => setOpen(false)}><FiX /> Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : segments.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No segments yet.</div>
      ) : (
        <div className="space-y-3">
          {segments.map((seg) => {
            const matched = applyFilter(seg.filter);
            return (
              <div key={seg.id} className="card">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold">{seg.name}</h3>
                    {seg.description && <p className="text-xs text-[var(--color-text-secondary)]">{seg.description}</p>}
                    <p className="text-xs mt-1">
                      {Object.entries(seg.filter).map(([k, v]) => `${k}: ${v}`).join(" · ") || "No filters"}
                    </p>
                    <p className="text-sm mt-2"><strong>{matched.length}</strong> customers match</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button className="btn-outline" onClick={() => setPreview(preview === seg.id ? null : seg.id)}>
                      {preview === seg.id ? "Hide" : "Preview"}
                    </button>
                    <button className="btn-outline" onClick={() => exportCsv(seg)}><FiDownload size={14} /> CSV</button>
                    <button className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(seg.id)}><FiTrash2 size={14} /></button>
                  </div>
                </div>
                {preview === seg.id && (
                  <div className="mt-4 max-h-64 overflow-y-auto border-t border-[var(--color-border)] pt-3">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-[var(--color-text-secondary)]">
                          <th className="text-left py-1">Email</th>
                          <th className="text-left py-1">Name</th>
                          <th className="text-right py-1">Orders</th>
                          <th className="text-right py-1">Spent</th>
                          <th className="text-left py-1">Joined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {matched.slice(0, 200).map((u) => {
                          const s = userStats.get(u.uid) || { spent: 0, count: 0 };
                          return (
                            <tr key={u.uid}>
                              <td className="py-1">{u.email}</td>
                              <td className="py-1">{u.displayName || "—"}</td>
                              <td className="py-1 text-right">{s.count}</td>
                              <td className="py-1 text-right">{formatINR(s.spent)}</td>
                              <td className="py-1 text-[var(--color-text-secondary)]">{formatDate(u.createdAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
