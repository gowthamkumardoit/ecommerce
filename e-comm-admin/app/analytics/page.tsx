"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { getAllOrders, getProducts } from "@/lib/firestore";
import type { Order, Product } from "@/lib/types";
import { formatINR } from "@/lib/format";

function toDate(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object" && v !== null && "toDate" in v) {
    return (v as { toDate: () => Date }).toDate();
  }
  if (typeof v === "string" || typeof v === "number") return new Date(v);
  return null;
}

type RangePreset = "7d" | "30d" | "90d" | "365d" | "all";

export default function AnalyticsPage() {
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [products, setProducts] = useState<(Product & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [preset, setPreset] = useState<RangePreset>("30d");

  useEffect(() => {
    Promise.all([getAllOrders(), getProducts()])
      .then(([o, p]) => { setOrders(o); setProducts(p); })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, []);

  const cutoff = useMemo(() => {
    if (preset === "all") return null;
    const days = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 }[preset];
    return new Date(Date.now() - days * 24 * 3600 * 1000);
  }, [preset]);

  const scoped = useMemo(() => {
    if (!cutoff) return orders;
    return orders.filter((o) => {
      const d = toDate(o.createdAt);
      return d && d >= cutoff;
    });
  }, [orders, cutoff]);

  const productLookup = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const { totals, daily, byCategory, byRegion, topProducts, funnel } = useMemo(() => {
    let revenue = 0, paidCount = 0;
    const dayMap = new Map<string, { revenue: number; count: number }>();
    const catMap = new Map<string, number>();
    const regionMap = new Map<string, { revenue: number; count: number }>();
    const productMap = new Map<string, { name: string; units: number; revenue: number }>();
    const totalViews = products.reduce((s, p) => s + (p.views || 0), 0);

    for (const o of scoped) {
      const d = toDate(o.createdAt);
      const key = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "unknown";

      const dayPrev = dayMap.get(key) || { revenue: 0, count: 0 };
      dayMap.set(key, {
        revenue: dayPrev.revenue + (o.paymentStatus === "paid" ? (o.total || 0) : 0),
        count: dayPrev.count + 1,
      });

      if (o.paymentStatus === "paid") {
        revenue += o.total || 0;
        paidCount++;

        const region = o.shippingAddress?.state || "Unknown";
        const rPrev = regionMap.get(region) || { revenue: 0, count: 0 };
        regionMap.set(region, { revenue: rPrev.revenue + (o.total || 0), count: rPrev.count + 1 });
      }

      for (const item of o.items || []) {
        const p = productLookup.get(item.productId);
        const cat = p?.category || "uncategorized";
        catMap.set(cat, (catMap.get(cat) || 0) + item.price * item.quantity);

        const prev = productMap.get(item.productId) || { name: item.name, units: 0, revenue: 0 };
        prev.units += item.quantity;
        prev.revenue += item.price * item.quantity;
        productMap.set(item.productId, prev);
      }
    }

    const daily = Array.from(dayMap.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ day: k, ...v }));
    const byCategory = Array.from(catMap.entries()).sort(([, a], [, b]) => b - a).map(([k, v]) => ({ category: k, revenue: v }));
    const byRegion = Array.from(regionMap.entries()).sort(([, a], [, b]) => b.revenue - a.revenue).map(([k, v]) => ({ region: k, ...v }));
    const topProducts = Array.from(productMap.entries()).sort(([, a], [, b]) => b.revenue - a.revenue).slice(0, 10).map(([id, v]) => ({ id, ...v }));

    const cartOrders = scoped.filter((o) => ["placed", "confirmed", "shipped", "delivered"].includes(o.status));
    const paidOrders = scoped.filter((o) => o.paymentStatus === "paid");
    const funnel = {
      views: totalViews,
      carts: cartOrders.length + scoped.filter((o) => o.status === "cancelled").length,
      checkouts: scoped.length,
      paid: paidOrders.length,
    };

    return {
      totals: { revenue, orders: scoped.length, paidCount, avgOrder: paidCount ? revenue / paidCount : 0 },
      daily, byCategory, byRegion, topProducts, funnel,
    };
  }, [scoped, productLookup, products]);

  const maxDaily = Math.max(1, ...daily.map((d) => d.revenue));
  const maxCat = Math.max(1, ...byCategory.map((c) => c.revenue));
  const maxRegion = Math.max(1, ...byRegion.map((r) => r.revenue));

  return (
    <div>
      <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Analytics</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">Paid orders drive revenue metrics.</p>
        </div>
        <div className="flex gap-2">
          {(["7d", "30d", "90d", "365d", "all"] as RangePreset[]).map((p) => (
            <button key={p} onClick={() => setPreset(p)} className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${preset === p ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "bg-white border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]"}`}>
              {p === "all" ? "All time" : p}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="card">
              <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Revenue</div>
              <div className="text-2xl font-bold mt-1">{formatINR(totals.revenue)}</div>
            </div>
            <div className="card">
              <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Paid Orders</div>
              <div className="text-2xl font-bold mt-1">{totals.paidCount}</div>
            </div>
            <div className="card">
              <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">All Orders</div>
              <div className="text-2xl font-bold mt-1">{totals.orders}</div>
            </div>
            <div className="card">
              <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Avg Order</div>
              <div className="text-2xl font-bold mt-1">{formatINR(totals.avgOrder)}</div>
            </div>
          </div>

          <div className="card mb-6">
            <h2 className="font-semibold mb-4">Conversion Funnel</h2>
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: "Product Views", value: funnel.views, rate: 100 },
                { label: "Carts/Checkouts", value: funnel.checkouts, rate: funnel.views ? (funnel.checkouts / funnel.views) * 100 : 0 },
                { label: "Paid Orders", value: funnel.paid, rate: funnel.views ? (funnel.paid / funnel.views) * 100 : 0 },
                { label: "Overall Conversion", value: funnel.views && funnel.paid ? ((funnel.paid / funnel.views) * 100).toFixed(2) + "%" : "—" },
              ].map((step) => (
                <div key={step.label} className="text-center py-4 rounded-md bg-[var(--color-surface)]">
                  <div className="text-2xl font-bold">{step.value}</div>
                  <div className="text-xs text-[var(--color-text-secondary)] mt-1">{step.label}</div>
                  {"rate" in step && typeof step.rate === "number" && (
                    <div className="text-xs text-[var(--color-primary)] mt-1">{step.rate.toFixed(1)}%</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6 mb-6">
            <div className="card">
              <h2 className="font-semibold mb-4">Daily Revenue</h2>
              {daily.length === 0 ? (
                <p className="text-sm text-[var(--color-text-secondary)]">No data.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                  {daily.map((d) => (
                    <div key={d.day}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span>{d.day}</span>
                        <span className="font-medium">{formatINR(d.revenue)}</span>
                      </div>
                      <div className="h-1.5 bg-[var(--color-surface)] rounded-full overflow-hidden">
                        <div className="h-full" style={{ width: `${(d.revenue / maxDaily) * 100}%`, backgroundColor: "var(--color-primary)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <h2 className="font-semibold mb-4">Revenue by Category</h2>
              {byCategory.length === 0 ? (
                <p className="text-sm text-[var(--color-text-secondary)]">No data.</p>
              ) : (
                <div className="space-y-3">
                  {byCategory.map((c) => (
                    <div key={c.category}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="capitalize">{c.category}</span>
                        <span className="font-medium">{formatINR(c.revenue)}</span>
                      </div>
                      <div className="h-2 bg-[var(--color-surface)] rounded-full overflow-hidden">
                        <div className="h-full" style={{ width: `${(c.revenue / maxCat) * 100}%`, backgroundColor: "var(--color-secondary-dark)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card">
              <h2 className="font-semibold mb-4">Sales by Region</h2>
              {byRegion.length === 0 ? (
                <p className="text-sm text-[var(--color-text-secondary)]">No regions yet.</p>
              ) : (
                <div className="space-y-3">
                  {byRegion.map((r) => (
                    <div key={r.region}>
                      <div className="flex justify-between text-xs mb-1">
                        <span>{r.region} <span className="text-[var(--color-text-secondary)]">({r.count} orders)</span></span>
                        <span className="font-medium">{formatINR(r.revenue)}</span>
                      </div>
                      <div className="h-2 bg-[var(--color-surface)] rounded-full overflow-hidden">
                        <div className="h-full" style={{ width: `${(r.revenue / maxRegion) * 100}%`, backgroundColor: "var(--color-accent)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-0 overflow-hidden">
              <div className="p-4 border-b border-[var(--color-border)] font-semibold">Top Products</div>
              {topProducts.length === 0 ? (
                <div className="p-4 text-sm text-[var(--color-text-secondary)]">No sales.</div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="table-th">Product</th>
                      <th className="table-th">Units</th>
                      <th className="table-th">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="table-td">{p.name}</td>
                        <td className="table-td">{p.units}</td>
                        <td className="table-td font-medium">{formatINR(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
