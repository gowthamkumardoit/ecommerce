"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiPlus, FiEdit2, FiTrash2, FiSave, FiX } from "react-icons/fi";
import { createCategory, deleteCategory, getCategories, updateCategory } from "@/lib/firestore";
import type { Category } from "@/lib/types";
import { slugify } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

type Draft = { name: string; slug: string; description: string; image: string };
const empty: Draft = { name: "", slug: "", description: "", image: "" };

export default function CategoriesPage() {
  const [cats, setCats] = useState<(Category & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState<Draft>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    getCategories()
      .then(setCats)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const startEdit = (c: Category & { id: string }) => {
    setEditingId(c.id);
    setDraft({ name: c.name, slug: c.slug, description: c.description || "", image: c.image || "" });
    setShowAdd(false);
  };

  const save = async () => {
    if (!draft.name.trim()) return toast.error("Name required");
    const payload = {
      name: draft.name.trim(),
      slug: draft.slug.trim() || slugify(draft.name),
      description: draft.description.trim(),
      image: draft.image.trim(),
    };
    setBusy(true);
    try {
      if (editingId) {
        await updateCategory(editingId, payload);
        toast.success("Updated");
      } else {
        await createCategory(payload);
        toast.success("Created");
      }
      setDraft(empty);
      setEditingId(null);
      setShowAdd(false);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: Category & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete category?",
      description: `"${c.name}" will be permanently removed.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteCategory(c.id);
      toast.success("Deleted");
      setCats((prev) => prev.filter((x) => x.id !== c.id));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const cancel = () => {
    setDraft(empty);
    setEditingId(null);
    setShowAdd(false);
  };

  const formOpen = showAdd || editingId;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Categories</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">{cats.length} total</p>
        </div>
        {!formOpen && (
          <button className="btn-primary" onClick={() => { setShowAdd(true); setDraft(empty); }}>
            <FiPlus /> Add Category
          </button>
        )}
      </div>

      {formOpen && (
        <div className="card mb-6 space-y-4">
          <h2 className="font-semibold">{editingId ? "Edit Category" : "New Category"}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Name *</label>
              <input
                className="input-field"
                value={draft.name}
                onChange={(e) => {
                  const v = e.target.value;
                  setDraft((d) => ({ ...d, name: v, slug: editingId ? d.slug : slugify(v) }));
                }}
              />
            </div>
            <div>
              <label className="label">Slug</label>
              <input
                className="input-field"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input-field"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Image URL</label>
            <input
              className="input-field"
              value={draft.image}
              onChange={(e) => setDraft({ ...draft, image: e.target.value })}
              placeholder="https://… or /images/categories/…"
            />
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={save} disabled={busy}>
              <FiSave /> {busy ? "Saving…" : "Save"}
            </button>
            <button className="btn-outline" onClick={cancel} disabled={busy}>
              <FiX /> Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : cats.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">
          No categories yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cats.map((c) => (
            <div key={c.id} className="card">
              {c.image ? (
                <div className="relative w-full h-32 mb-3 rounded overflow-hidden bg-[var(--color-surface)]">
                  <Image src={c.image} alt={c.name} fill className="object-cover" />
                </div>
              ) : (
                <div className="w-full h-32 mb-3 rounded bg-[var(--color-surface)]" />
              )}
              <h3 className="font-semibold">{c.name}</h3>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">/{c.slug}</p>
              {c.description && <p className="text-xs mt-2 line-clamp-2">{c.description}</p>}
              <div className="flex gap-2 mt-3">
                <button className="btn-outline flex-1" onClick={() => startEdit(c)}>
                  <FiEdit2 size={14} /> Edit
                </button>
                <button
                  className="btn-outline !px-3 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]"
                  onClick={() => remove(c)}
                >
                  <FiTrash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
