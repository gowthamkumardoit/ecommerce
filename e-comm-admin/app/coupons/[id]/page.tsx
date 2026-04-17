"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiArrowLeft, FiTag, FiDownload } from "react-icons/fi";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getOrdersByCouponCode } from "@/lib/firestore";
import type { Coupon, Order } from "@/lib/types";
import { formatINR, formatDateTime } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

export default function CouponDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [coupon, setCoupon] = useState<(Coupon & { id: string }) | null>(null);
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const snap = await getDoc(doc(db, "coupons", id));
        if (!snap.exists()) {
          toast.error("Coupon not found");
          return;
        }
        const c = { id: snap.id, ...snap.data() } as Coupon & { id: string };
        setCoupon(c);
        const list = await getOrdersByCouponCode(c.code);
        setOrders(list);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(orders, 20);

  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.paymentStatus === "paid");
    return {
      totalOrders: orders.length,
      paidOrders: paid.length,
      totalDiscountGiven: orders.reduce((s, o) => s + (o.discount || 0), 0),
      revenueAfterDiscount: paid.reduce((s, o) => s + (o.total || 0), 0),
      uniqueCustomers: new Set(orders.map((o) => o.userId)).size,
    };
  }, [orders]);

  const exportCsv = () => {
    if (!coupon) return;
    const header = "order_id,date,customer,subtotal,discount,total,status,payment";
    const rows = orders.map((o) =>
      [
        o.id,
        formatDateTime(o.createdAt).replace(/,/g, ""),
        o.shippingAddress?.name || "—",
        o.subtotal,
        o.discount || 0,
        o.total,
        o.status,
        o.paymentStatus,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coupon-${coupon.code}-redemptions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  if (!coupon) return <div className="p-8 text-center text-sm">Coupon not found.</div>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link href="/coupons" className="btn-outline !px-2"><FiArrowLeft /></Link>
        <FiTag size={20} style={{ color: "var(--color-primary)" }} />
        <div className="flex-1">
          <h1 className="text-2xl font-bold font-mono" style={{ fontFamily: "var(--font-playfair)" }}>{coupon.code}</h1>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {coupon.type === "percent" ? `${coupon.value}% off` : `${formatINR(coupon.value)} off`}
            {coupon.minCart ? ` · min cart ${formatINR(coupon.minCart)}` : ""}
            {coupon.maxDiscount ? ` · max discount ${formatINR(coupon.maxDiscount)}` : ""}
          </p>
        </div>
        {orders.length > 0 && <button className="btn-outline" onClick={exportCsv}><FiDownload /> Export CSV</button>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Redemptions</div>
          <div className="text-2xl font-bold mt-1">{stats.totalOrders}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Paid</div>
          <div className="text-2xl font-bold mt-1">{stats.paidOrders}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Customers</div>
          <div className="text-2xl font-bold mt-1">{stats.uniqueCustomers}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Discount Given</div>
          <div className="text-2xl font-bold mt-1">{formatINR(stats.totalDiscountGiven)}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Revenue (paid)</div>
          <div className="text-2xl font-bold mt-1">{formatINR(stats.revenueAfterDiscount)}</div>
        </div>
      </div>

      {coupon.usageLimit && (
        <div className="card mb-6">
          <div className="flex items-center justify-between mb-2 text-sm">
            <span>Usage limit</span>
            <span className="font-medium">{coupon.usedCount || 0} / {coupon.usageLimit}</span>
          </div>
          <div className="h-2 bg-[var(--color-surface)] rounded-full overflow-hidden">
            <div className="h-full bg-[var(--color-primary)]" style={{ width: `${Math.min(100, ((coupon.usedCount || 0) / coupon.usageLimit) * 100)}%` }} />
          </div>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border)] font-semibold">Orders that used this coupon</div>
        {orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No redemptions yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Order</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Subtotal</th>
                  <th className="table-th">Discount</th>
                  <th className="table-th">Total</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((o) => (
                  <tr key={o.id}>
                    <td className="table-td">
                      <Link href={`/orders/${o.id}`} className="text-[var(--color-primary)] hover:underline">
                        #{o.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="table-td text-[var(--color-text-secondary)]">{formatDateTime(o.createdAt)}</td>
                    <td className="table-td">{o.shippingAddress?.name || "—"}</td>
                    <td className="table-td">{formatINR(o.subtotal)}</td>
                    <td className="table-td text-[var(--color-success)]">− {formatINR(o.discount || 0)}</td>
                    <td className="table-td font-medium">{formatINR(o.total)}</td>
                    <td className="table-td">
                      <span className={`badge ${o.paymentStatus === "paid" ? "badge-success" : "badge-warning"}`}>
                        {o.paymentStatus}
                      </span>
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
