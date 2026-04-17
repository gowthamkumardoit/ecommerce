"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiX, FiDatabase } from "react-icons/fi";
import { getAllMetadata, setMetadata, type MetadataType } from "@/lib/firestore";

type State = Record<MetadataType, string[]>;

const SECTIONS: { type: MetadataType; label: string; hint: string; placeholder: string }[] = [
  {
    type: "fabrics",
    label: "Fabrics",
    hint: "Used in the Fabric dropdown on the product form.",
    placeholder: "e.g. Pure Silk",
  },
  {
    type: "tags",
    label: "Tags",
    hint: "Used for storefront filters (bestseller, premium, new…).",
    placeholder: "e.g. bestseller",
  },
  {
    type: "occasions",
    label: "Occasions",
    hint: "Used when describing when a saree is worn.",
    placeholder: "e.g. Wedding",
  },
];

export default function MasterDataPage() {
  const [data, setData] = useState<State>({ fabrics: [], tags: [], occasions: [] });
  const [drafts, setDrafts] = useState<Record<MetadataType, string>>({
    fabrics: "",
    tags: "",
    occasions: "",
  });
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<MetadataType | null>(null);

  useEffect(() => {
    getAllMetadata()
      .then(setData)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const save = async (type: MetadataType, values: string[]) => {
    setSavingKey(type);
    try {
      await setMetadata(type, values);
      const clean = Array.from(new Set(values.map((v) => v.trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      );
      setData((d) => ({ ...d, [type]: clean }));
      toast.success(`${type} updated`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingKey(null);
    }
  };

  const addValue = (type: MetadataType) => {
    const v = drafts[type].trim();
    if (!v) return;
    if (data[type].some((existing) => existing.toLowerCase() === v.toLowerCase())) {
      toast.error("Already exists");
      return;
    }
    save(type, [...data[type], v]);
    setDrafts((d) => ({ ...d, [type]: "" }));
  };

  const removeValue = (type: MetadataType, value: string) => {
    save(
      type,
      data[type].filter((v) => v !== value)
    );
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiDatabase size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
            Master Data
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Central lists reused across the product form — edit once, use everywhere.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {SECTIONS.map(({ type, label, hint, placeholder }) => (
            <div key={type} className="card">
              <div className="flex items-baseline justify-between mb-1">
                <h2 className="font-semibold">{label}</h2>
                <span className="text-xs text-[var(--color-text-secondary)]">
                  {data[type].length} items
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mb-4">{hint}</p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addValue(type);
                }}
                className="flex gap-2 mb-4"
              >
                <input
                  className="input-field"
                  placeholder={placeholder}
                  value={drafts[type]}
                  onChange={(e) => setDrafts((d) => ({ ...d, [type]: e.target.value }))}
                  disabled={savingKey === type}
                />
                <button
                  type="submit"
                  className="btn-primary shrink-0"
                  disabled={savingKey === type || !drafts[type].trim()}
                >
                  <FiPlus />
                </button>
              </form>

              {data[type].length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)] italic">
                  No values yet. Add one above.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data[type].map((value) => (
                    <span
                      key={value}
                      className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full text-xs border border-[var(--color-border)] bg-[var(--color-surface)]"
                    >
                      <span>{value}</span>
                      <button
                        type="button"
                        onClick={() => removeValue(type, value)}
                        className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-[var(--color-error)] hover:text-white transition-colors"
                        disabled={savingKey === type}
                        aria-label={`Remove ${value}`}
                      >
                        <FiX size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
