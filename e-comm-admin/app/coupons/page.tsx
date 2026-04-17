"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2, FiEdit2, FiSave, FiX, FiTag, FiBarChart2 } from "react-icons/fi";
import { createCoupon, deleteCoupon, getCoupons, updateCoupon } from "@/lib/firestore";
import type { Coupon } from "@/lib/types";
import { formatINR, formatDate } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";
import { confirmDialog } from "@/components/Dialog";

type Draft = {
  code: string;
  type: "percent" | "flat";
  value: string;
  minCart: string;
  maxDiscount: string;
  usageLimit: string;
  perUserLimit: string;
  expiresAt: string;
  active: boolean;
};

const empty: Draft = {
  code: "",
  type: "percent",
  value: "",
  minCart: "",
  maxDiscount: "",
  usageLimit: "",
  perUserLimit: "",
  expiresAt: "",
  active: true,
};

function toDraft(c: Coupon & { id: string }): Draft {
  return {
    code: c.code,
    type: c.type,
    value: String(c.value || ""),
    minCart: c.minCart ? String(c.minCart) : "",
    maxDiscount: c.maxDiscount ? String(c.maxDiscount) : "",
    usageLimit: c.usageLimit ? String(c.usageLimit) : "",
    perUserLimit: c.perUserLimit ? String(c.perUserLimit) : "",
    expiresAt:
      c.expiresAt && "toDate" in (c.expiresAt as object)
        ? ((c.expiresAt as unknown as { toDate: () => Date }).toDate()).toISOString().slice(0, 10)
        : "",
    active: c.active,
  };
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<(Coupon & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(coupons, 20);

  const load = () => {
    setLoading(true);
    getCoupons()
      .then(setCoupons)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const startEdit = (c: Coupon & { id: string }) => {
    setEditingId(c.id);
    setDraft(toDraft(c));
    setOpen(true);
  };

  const save = async () => {
    if (!draft.code.trim()) return toast.error("Code required");
    if (!draft.value || isNaN(Number(draft.value))) return toast.error("Value required");
    setBusy(true);
    try {
      const payload = {
        code: draft.code.toUpperCase().trim(),
        type: draft.type,
        value: Number(draft.value),
        minCart: draft.minCart ? Number(draft.minCart) : undefined,
        maxDiscount: draft.maxDiscount ? Number(draft.maxDiscount) : undefined,
        usageLimit: draft.usageLimit ? Number(draft.usageLimit) : undefined,
        perUserLimit: draft.perUserLimit ? Number(draft.perUserLimit) : undefined,
        expiresAt: draft.expiresAt ? new Date(draft.expiresAt) : null,
        active: draft.active,
      };
      // Strip undefined keys
      Object.keys(payload).forEach((k) => {
        if ((payload as Record<string, unknown>)[k] === undefined) delete (payload as Record<string, unknown>)[k];
      });
      if (editingId) await updateCoupon(editingId, payload);
      else await createCoupon(payload as Parameters<typeof createCoupon>[0]);
      toast.success(editingId ? "Updated" : "Created");
      setOpen(false);
      setEditingId(null);
      setDraft(empty);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: Coupon & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete coupon?",
      description: `Code "${c.code}" will be permanently removed.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteCoupon(c.id);
      toast.success("Deleted");
      setCoupons((prev) => prev.filter((x) => x.id !== c.id));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiTag size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Coupons</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{coupons.length} total</p>
          </div>
        </div>
        {!open && (
          <button className="btn-primary" onClick={() => { setDraft(empty); setEditingId(null); setOpen(true); }}>
            <FiPlus /> New Coupon
          </button>
        )}
      </div>

      {open && (
        <div className="card mb-6 space-y-4">
          <h2 className="font-semibold">{editingId ? "Edit Coupon" : "New Coupon"}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Code *</label>
              <input className="input-field uppercase" value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                placeholder="DRAPE10" />
            </div>
            <div>
              <label className="label">Type *</label>
              <select className="input-field" value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value as "percent" | "flat" })}>
                <option value="percent">Percent off</option>
                <option value="flat">Flat amount off</option>
              </select>
            </div>
            <div>
              <label className="label">{draft.type === "percent" ? "Percent *" : "Amount (₹) *"}</label>
              <input type="number" className="input-field" value={draft.value}
                onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
            </div>
            <div>
              <label className="label">Min cart (₹)</label>
              <input type="number" className="input-field" value={draft.minCart}
                onChange={(e) => setDraft({ ...draft, minCart: e.target.value })} />
            </div>
            {draft.type === "percent" && (
              <div>
                <label className="label">Max discount cap (₹)</label>
                <input type="number" className="input-field" value={draft.maxDiscount}
                  onChange={(e) => setDraft({ ...draft, maxDiscount: e.target.value })} />
              </div>
            )}
            <div>
              <label className="label">Usage limit (total)</label>
              <input type="number" className="input-field" value={draft.usageLimit}
                onChange={(e) => setDraft({ ...draft, usageLimit: e.target.value })} />
            </div>
            <div>
              <label className="label">Per-user limit</label>
              <input type="number" className="input-field" value={draft.perUserLimit}
                onChange={(e) => setDraft({ ...draft, perUserLimit: e.target.value })} />
            </div>
            <div>
              <label className="label">Expires on</label>
              <input type="date" className="input-field" value={draft.expiresAt}
                onChange={(e) => setDraft({ ...draft, expiresAt: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.active}
              onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
            Active
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={busy}><FiSave />{busy ? "Saving…" : "Save"}</button>
            <button className="btn-outline" onClick={() => { setOpen(false); setEditingId(null); }}><FiX /> Cancel</button>
          </div>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : coupons.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No coupons yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Code</th>
                  <th className="table-th">Discount</th>
                  <th className="table-th">Min Cart</th>
                  <th className="table-th">Used / Limit</th>
                  <th className="table-th">Expires</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((c) => (
                  <tr key={c.id}>
                    <td className="table-td font-mono font-semibold">{c.code}</td>
                    <td className="table-td">
                      {c.type === "percent" ? `${c.value}% off` : `${formatINR(c.value)} off`}
                      {c.maxDiscount ? ` (max ${formatINR(c.maxDiscount)})` : ""}
                    </td>
                    <td className="table-td">{c.minCart ? formatINR(c.minCart) : "—"}</td>
                    <td className="table-td">{c.usedCount || 0} / {c.usageLimit ?? "∞"}</td>
                    <td className="table-td text-[var(--color-text-secondary)]">{formatDate(c.expiresAt)}</td>
                    <td className="table-td">
                      <span className={`badge ${c.active ? "badge-success" : "badge-neutral"}`}>
                        {c.active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="table-td">
                      <div className="flex justify-end gap-2">
                        <Link href={`/coupons/${c.id}`} className="btn-outline !py-1.5 !px-2.5" title="Usage report">
                          <FiBarChart2 size={14} />
                        </Link>
                        <button className="btn-outline !py-1.5 !px-2.5" onClick={() => startEdit(c)}><FiEdit2 size={14} /></button>
                        <button className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]"
                          onClick={() => remove(c)}><FiTrash2 size={14} /></button>
                      </div>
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
