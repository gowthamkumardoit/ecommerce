"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX, FiTruck } from "react-icons/fi";
import { createShippingZone, deleteShippingZone, getShippingZones, updateShippingZone } from "@/lib/firestore";
import type { ShippingZone } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

type Draft = { name: string; states: string; pincodePrefixes: string; rate: string; freeAbove: string; active: boolean };
const empty: Draft = { name: "", states: "", pincodePrefixes: "", rate: "", freeAbove: "", active: true };

export default function ShippingPage() {
  const [zones, setZones] = useState<(ShippingZone & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    getShippingZones().then(setZones).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const splitCsv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  const save = async () => {
    if (!draft.name.trim()) return toast.error("Name required");
    if (!draft.rate || isNaN(Number(draft.rate))) return toast.error("Rate required");
    setBusy(true);
    try {
      const payload = {
        name: draft.name.trim(),
        states: splitCsv(draft.states),
        pincodePrefixes: splitCsv(draft.pincodePrefixes),
        rate: Number(draft.rate),
        freeAbove: draft.freeAbove ? Number(draft.freeAbove) : undefined,
        active: draft.active,
      };
      Object.keys(payload).forEach((k) => {
        if ((payload as Record<string, unknown>)[k] === undefined) delete (payload as Record<string, unknown>)[k];
      });
      if (editingId) await updateShippingZone(editingId, payload);
      else await createShippingZone(payload as Parameters<typeof createShippingZone>[0]);
      toast.success("Saved");
      setDraft(empty); setEditingId(null); setOpen(false); load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const edit = (z: ShippingZone & { id: string }) => {
    setEditingId(z.id);
    setDraft({
      name: z.name,
      states: (z.states || []).join(", "),
      pincodePrefixes: (z.pincodePrefixes || []).join(", "),
      rate: String(z.rate),
      freeAbove: z.freeAbove ? String(z.freeAbove) : "",
      active: z.active,
    });
    setOpen(true);
  };

  const remove = async (z: ShippingZone & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete shipping zone?",
      description: `"${z.name}" will no longer be available at checkout.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteShippingZone(z.id);
    setZones((prev) => prev.filter((x) => x.id !== z.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiTruck size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Shipping Zones</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">Define rates per state / pincode prefix</p>
          </div>
        </div>
        {!open && <button className="btn-primary" onClick={() => setOpen(true)}><FiPlus /> New Zone</button>}
      </div>

      {open && (
        <div className="card mb-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Name *</label>
              <input className="input-field" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="South India" />
            </div>
            <div>
              <label className="label">Rate (₹) *</label>
              <input type="number" className="input-field" value={draft.rate} onChange={(e) => setDraft({ ...draft, rate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">States (comma separated)</label>
            <input className="input-field" value={draft.states} onChange={(e) => setDraft({ ...draft, states: e.target.value })}
              placeholder="Tamil Nadu, Kerala, Karnataka" />
          </div>
          <div>
            <label className="label">Pincode prefixes</label>
            <input className="input-field" value={draft.pincodePrefixes} onChange={(e) => setDraft({ ...draft, pincodePrefixes: e.target.value })}
              placeholder="60, 61, 69" />
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">Match by starts-with. e.g. &quot;60&quot; matches 600001.</p>
          </div>
          <div>
            <label className="label">Free shipping above (₹)</label>
            <input type="number" className="input-field" value={draft.freeAbove} onChange={(e) => setDraft({ ...draft, freeAbove: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={busy}><FiSave /> Save</button>
            <button className="btn-outline" onClick={() => { setOpen(false); setEditingId(null); }}><FiX /> Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : zones.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No zones yet.</div>
      ) : (
        <div className="space-y-3">
          {zones.map((z) => (
            <div key={z.id} className="card flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{z.name}</h3>
                  <span className={`badge ${z.active ? "badge-success" : "badge-neutral"}`}>{z.active ? "Active" : "Paused"}</span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                  {(z.states || []).join(", ") || "All states"}
                  {z.pincodePrefixes?.length ? ` · prefixes: ${z.pincodePrefixes.join(", ")}` : ""}
                </p>
                <p className="text-sm mt-1">
                  Rate: <strong>{formatINR(z.rate)}</strong>
                  {z.freeAbove ? <> · Free above <strong>{formatINR(z.freeAbove)}</strong></> : null}
                </p>
              </div>
              <button className="btn-outline !px-3" onClick={() => edit(z)}><FiEdit2 size={14} /></button>
              <button className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(z)}><FiTrash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
