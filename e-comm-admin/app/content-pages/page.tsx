"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiPlus, FiFileText, FiEdit2, FiTrash2, FiEye, FiEyeOff } from "react-icons/fi";
import {
  deleteContentPage,
  getContentPages,
  updateContentPage,
} from "@/lib/firestore-content";
import type { ContentPage } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";

export default function ContentPagesAdmin() {
  const [pages, setPages] = useState<(ContentPage & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getContentPages()
      .then(setPages)
      .catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))
      .finally(() => setLoading(false));
  }, []);

  const togglePublish = async (p: ContentPage & { id: string }) => {
    try {
      await updateContentPage(p.id, { published: !p.published });
      setPages((prev) => prev.map((x) => (x.id === p.id ? { ...x, published: !p.published } : x)));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  const remove = async (p: ContentPage & { id: string }) => {
    const ok = await confirmDialog({
      title: "Delete page?",
      description: `"${p.title}" will be permanently removed.`,
      tone: "danger",
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await deleteContentPage(p.id);
      setPages((prev) => prev.filter((x) => x.id !== p.id));
      toast.success("Deleted");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <FiFileText size={22} style={{ color: "var(--color-primary)" }} />
          <div>
            <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Content Pages</h1>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              About, FAQ, Privacy, Terms, Shipping Policy…
            </p>
          </div>
        </div>
        <Link href="/content-pages/new" className="btn-primary">
          <FiPlus /> New Page
        </Link>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : pages.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
            No pages yet. Create an About, FAQ, or Terms page to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Title</th>
                  <th className="table-th">Slug</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Updated</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={p.id}>
                    <td className="table-td font-medium">{p.title}</td>
                    <td className="table-td font-mono text-xs text-[var(--color-text-secondary)]">/pages/{p.slug}</td>
                    <td className="table-td">
                      <span className={`badge ${p.published ? "badge-success" : "badge-neutral"}`}>
                        {p.published ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="table-td text-xs text-[var(--color-text-secondary)]">{formatDate(p.updatedAt)}</td>
                    <td className="table-td">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          className="btn-outline !py-1.5 !px-2.5"
                          title={p.published ? "Unpublish" : "Publish"}
                          onClick={() => togglePublish(p)}
                        >
                          {p.published ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                        </button>
                        <Link href={`/content-pages/${p.id}`} className="btn-outline !py-1.5 !px-2.5">
                          <FiEdit2 size={14} />
                        </Link>
                        <button
                          className="btn-outline !py-1.5 !px-2.5 hover:!border-[var(--color-error)] hover:!text-[var(--color-error)]"
                          onClick={() => remove(p)}
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
