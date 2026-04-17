"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiX, FiUpload, FiCheck, FiSearch } from "react-icons/fi";
import { listMedia, uploadMedia, type MediaItem } from "@/lib/media";

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (urls: string[]) => void;
  multiple?: boolean;
}

export default function MediaPicker({ open, onClose, onPick, multiple = true }: Props) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSelected(new Set());
    listMedia()
      .then(setItems)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const filtered = search
    ? items.filter((m) => m.name.toLowerCase().includes(search.toLowerCase()))
    : items;

  const toggle = (url: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(url)) {
        next.delete(url);
      } else {
        if (!multiple) next.clear();
        next.add(url);
      }
      return next;
    });
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const newUrls: string[] = [];
      for (const f of Array.from(files)) {
        const m = await uploadMedia(f);
        newUrls.push(m.url);
      }
      toast.success(`Uploaded ${files.length}`);
      // Reload library and pre-select uploads
      const fresh = await listMedia();
      setItems(fresh);
      setSelected((s) => {
        const next = new Set(s);
        for (const u of newUrls) next.add(u);
        return next;
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirm = () => {
    const urls = Array.from(selected);
    if (urls.length === 0) return toast.error("Pick at least one image");
    onPick(urls);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[85vh] flex flex-col">
        <div className="p-4 border-b border-[var(--color-border)] flex items-center justify-between">
          <h2 className="font-semibold text-lg">Media Library</h2>
          <button onClick={onClose} className="p-1 hover:bg-[var(--color-surface)] rounded"><FiX /></button>
        </div>

        <div className="p-4 border-b border-[var(--color-border)] flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
            <input
              className="input-field pl-10"
              placeholder="Search by filename…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="btn-outline cursor-pointer">
            <FiUpload /> {uploading ? "Uploading…" : "Upload"}
            <input ref={fileRef} type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files)} disabled={uploading} />
          </label>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          {loading ? (
            <p className="text-center text-sm text-[var(--color-text-secondary)] py-8">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-sm text-[var(--color-text-secondary)] py-8">
              {search ? "No matches." : "No media yet — upload above."}
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {filtered.map((m) => {
                const isSel = selected.has(m.url);
                return (
                  <button
                    key={m.path}
                    type="button"
                    onClick={() => toggle(m.url)}
                    className={`relative aspect-square rounded-md overflow-hidden border-2 transition-all ${
                      isSel ? "border-[var(--color-primary)] ring-2 ring-[color:var(--color-primary)]/20" : "border-[var(--color-border)] hover:border-[var(--color-primary)]"
                    }`}
                  >
                    <Image src={m.url} alt={m.name} fill className="object-cover" sizes="(max-width: 768px) 33vw, 16vw" />
                    {isSel && (
                      <div className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center">
                        <FiCheck size={14} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-[var(--color-border)] flex items-center justify-between">
          <p className="text-sm text-[var(--color-text-secondary)]">
            {selected.size} selected
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-outline">Cancel</button>
            <button onClick={confirm} className="btn-primary" disabled={selected.size === 0}>
              Use {multiple ? "selected" : "image"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
