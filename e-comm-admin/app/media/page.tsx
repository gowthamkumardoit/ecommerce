"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { FiUpload, FiTrash2, FiCopy, FiImage } from "react-icons/fi";
import { deleteMedia, listMedia, uploadMedia, type MediaItem } from "@/lib/media";
import { confirmDialog } from "@/components/Dialog";

function formatBytes(n = 0) {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export default function MediaPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await listMedia());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        await uploadMedia(f);
      }
      toast.success(`Uploaded ${files.length} file(s)`);
      await load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async (m: MediaItem) => {
    const ok = await confirmDialog({
      title: "Delete file?",
      description: `${m.name} will be permanently removed from storage.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteMedia(m.path);
      setItems((p) => p.filter((x) => x.path !== m.path));
      toast.success("Deleted");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const copyUrl = async (url: string) => {
    await navigator.clipboard.writeText(url);
    toast.success("URL copied");
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FiImage size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Media Library</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">{items.length} files</p>
          </div>
        </div>
        <label className="btn-primary cursor-pointer">
          <FiUpload /> {uploading ? "Uploading…" : "Upload"}
          <input ref={inputRef} type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleFiles(e.target.files)} disabled={uploading} />
        </label>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : items.length === 0 ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">No files yet. Upload to get started.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((m) => (
            <div key={m.path} className="card">
              <div className="relative aspect-square mb-2 rounded overflow-hidden bg-[var(--color-surface)]">
                <Image src={m.url} alt={m.name} fill className="object-cover" sizes="(max-width: 768px) 50vw, 25vw" />
              </div>
              <p className="text-xs font-medium truncate" title={m.name}>{m.name}</p>
              <p className="text-xs text-[var(--color-text-secondary)]">{formatBytes(m.size)}</p>
              <div className="flex gap-2 mt-2">
                <button className="btn-outline flex-1 !py-1" onClick={() => copyUrl(m.url)} title="Copy URL">
                  <FiCopy size={12} /> Copy
                </button>
                <button className="btn-outline !px-2 !py-1 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]" onClick={() => remove(m)}>
                  <FiTrash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
