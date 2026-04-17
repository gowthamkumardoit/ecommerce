"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2, FiSave, FiX, FiBell, FiEdit2 } from "react-icons/fi";
import { createAnnouncement, deleteAnnouncement, getAnnouncements, updateAnnouncement } from "@/lib/firestore";
import type { Announcement } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

type Draft = { text: string; href: string; active: boolean; startsAt: string; endsAt: string };
const empty: Draft = { text: "", href: "", active: true, startsAt: "", endsAt: "" };

function dateInputValue(v: unknown): string {
  if (!v) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && v !== null && "toDate" in v) {
    return (v as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  if (typeof v === "string") return v.slice(0, 10);
  return "";
}

export default function AnnouncementsPage() {
  const [items, setItems] = useState<(Announcement & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft>(empty);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    getAnnouncements().then(setItems).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const startNew = () => {
    setEditingId(null);
    setDraft(empty);
    setOpen(true);
  };

  const startEdit = (a: Announcement & { id: string }) => {
    setEditingId(a.id);
    setDraft({
      text: a.text,
      href: a.href || "",
      active: a.active,
      startsAt: dateInputValue(a.startsAt),
      endsAt: dateInputValue(a.endsAt),
    });
    setOpen(true);
  };

  const save = async () => {
    if (!draft.text.trim()) return toast.error("Text required");
    setBusy(true);
    try {
      const payload = {
        text: draft.text.trim(),
        href: draft.href.trim() || undefined,
        active: draft.active,
        startsAt: draft.startsAt ? new Date(draft.startsAt) : null,
        endsAt: draft.endsAt ? new Date(draft.endsAt) : null,
      };
      if (editingId) {
        await updateAnnouncement(editingId, payload);
        toast.success("Updated");
      } else {
        await createAnnouncement(payload);
        toast.success("Created");
      }
      setDraft(empty); setEditingId(null); setOpen(false); load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (a: Announcement & { id: string }) => {
    await updateAnnouncement(a.id, { active: !a.active });
    setItems((prev) => prev.map((x) => (x.id === a.id ? { ...x, active: !a.active } : x)));
  };

  const remove = async (a: Announcement & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete announcement?",
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    await deleteAnnouncement(a.id);
    setItems((prev) => prev.filter((x) => x.id !== a.id));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiBell size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Announcements</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">Top-bar promotional text (storefront header)</p>
          </div>
        </div>
        {!open && <button className="btn-primary" onClick={startNew}><FiPlus /> New</button>}
      </div>

      {open && (
        <div className="card mb-6 space-y-4">
          <h2 className="font-semibold">{editingId ? "Edit Announcement" : "New Announcement"}</h2>
          <div>
            <label className="label">Text *</label>
            <input className="input-field" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              placeholder="Free shipping on orders above ₹999" />
          </div>
          <div>
            <label className="label">Link URL</label>
            <input className="input-field" value={draft.href} onChange={(e) => setDraft({ ...draft, href: e.target.value })} placeholder="/shop" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Starts</label>
              <input type="date" className="input-field" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
            </div>
            <div>
              <label className="label">Ends</label>
              <input type="date" className="input-field" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /> Active
          </label>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={busy}><FiSave /> {busy ? "Saving…" : "Save"}</button>
            <button className="btn-outline" onClick={() => { setOpen(false); setEditingId(null); setDraft(empty); }}><FiX /> Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : items.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No announcements yet.</div>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="card flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{a.text}</p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {a.href || "no link"} · {formatDate(a.startsAt)} → {formatDate(a.endsAt)}
                </p>
              </div>
              <button className={`badge ${a.active ? "badge-success" : "badge-neutral"} cursor-pointer`} onClick={() => toggle(a)}>
                {a.active ? "Active" : "Paused"}
              </button>
              <button className="btn-outline !px-3" onClick={() => startEdit(a)} title="Edit">
                <FiEdit2 size={14} />
              </button>
              <button className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(a)}>
                <FiTrash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
