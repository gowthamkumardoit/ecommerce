"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiBox, FiArrowUp, FiArrowDown, FiAlertTriangle } from "react-icons/fi";
import { adjustStock, getInventoryLogs, getProducts, getSettings } from "@/lib/firestore";
import type { InventoryLog, Product, StoreSettings } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

export default function InventoryPage() {
  const [products, setProducts] = useState<(Product & { id: string })[]>([]);
  const [logs, setLogs] = useState<(InventoryLog & { id: string })[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [adjusting, setAdjusting] = useState<string | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");

  const productsP = usePagination(products, 20);
  const logsP = usePagination(logs, 25);

  const load = async () => {
    setLoading(true);
    try {
      const [p, l, s] = await Promise.all([getProducts(), getInventoryLogs(), getSettings()]);
      setProducts(p); setLogs(l); setSettings(s);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const threshold = settings?.lowStockThreshold ?? 5;
  const low = products.filter((p) => (p.stock ?? 0) < (p.lowStockThreshold ?? threshold));

  const submitAdjust = async (p: Product & { id: string }) => {
    const d = Number(delta);
    if (!d) return toast.error("Enter a non-zero delta");
    if (!reason.trim()) return toast.error("Reason required");
    try {
      await adjustStock(p.id, p.name, d, reason.trim(), p.stock ?? 0);
      toast.success(`Stock updated`);
      setAdjusting(null); setDelta(""); setReason("");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <FiBox size={22} style={{ color: "var(--color-primary)" }} />
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Inventory</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Adjust stock and view history</p>
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : (
        <>
          {low.length > 0 && (
            <div className="card mb-6" style={{ borderColor: "var(--color-warning)" }}>
              <div className="flex items-center gap-2 mb-2">
                <FiAlertTriangle style={{ color: "var(--color-warning)" }} />
                <h2 className="font-semibold">Low Stock ({low.length})</h2>
              </div>
              <ul className="text-sm space-y-1">
                {low.map((p) => (
                  <li key={p.id} className="flex justify-between">
                    <span>{p.name}</span>
                    <span className="text-[var(--color-warning)] font-medium">{p.stock ?? 0} units</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card p-0 overflow-hidden mb-6">
            <div className="p-4 border-b border-[var(--color-border)] font-semibold">All Products</div>
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Product</th>
                  <th className="table-th">Stock</th>
                  <th className="table-th">Threshold</th>
                  <th className="table-th text-right">Adjust</th>
                </tr>
              </thead>
              <tbody>
                {productsP.paged.map((p) => (
                  <tr key={p.id}>
                    <td className="table-td">{p.name}</td>
                    <td className="table-td font-medium">{p.stock ?? 0}</td>
                    <td className="table-td text-[var(--color-text-secondary)]">{p.lowStockThreshold ?? threshold}</td>
                    <td className="table-td">
                      {adjusting === p.id ? (
                        <div className="flex gap-2 justify-end flex-wrap">
                          <input type="number" placeholder="±qty" className="input-field !w-20" value={delta} onChange={(e) => setDelta(e.target.value)} />
                          <input placeholder="reason" className="input-field !w-40" value={reason} onChange={(e) => setReason(e.target.value)} />
                          <button className="btn-primary" onClick={() => submitAdjust(p)}>Save</button>
                          <button className="btn-outline" onClick={() => { setAdjusting(null); setDelta(""); setReason(""); }}>Cancel</button>
                        </div>
                      ) : (
                        <button className="btn-outline" onClick={() => setAdjusting(p.id)}>Adjust</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={productsP.page} totalPages={productsP.totalPages} total={productsP.total} pageSize={productsP.pageSize}
              onPageChange={productsP.setPage} onPageSizeChange={productsP.setPageSize}
            />
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="p-4 border-b border-[var(--color-border)] font-semibold">Recent Adjustments</div>
            {logs.length === 0 ? (
              <div className="p-4 text-center text-sm text-[var(--color-text-secondary)]">No adjustments yet.</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-th">When</th>
                    <th className="table-th">Product</th>
                    <th className="table-th">Change</th>
                    <th className="table-th">Before → After</th>
                    <th className="table-th">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {logsP.paged.map((l) => (
                    <tr key={l.id}>
                      <td className="table-td text-[var(--color-text-secondary)] whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                      <td className="table-td">{l.productName || l.productId}</td>
                      <td className="table-td">
                        <span className={`inline-flex items-center gap-1 ${l.change > 0 ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}>
                          {l.change > 0 ? <FiArrowUp /> : <FiArrowDown />} {Math.abs(l.change)}
                        </span>
                      </td>
                      <td className="table-td">{l.beforeStock} → {l.afterStock}</td>
                      <td className="table-td text-[var(--color-text-secondary)]">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {logsP.total > 0 && (
              <Pagination
                page={logsP.page} totalPages={logsP.totalPages} total={logsP.total} pageSize={logsP.pageSize}
                onPageChange={logsP.setPage} onPageSizeChange={logsP.setPageSize}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
