"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiSearch, FiDownload, FiX } from "react-icons/fi";
import { getAllOrders } from "@/lib/firestore";
import type { Order } from "@/lib/types";
import { formatINR, formatDate } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

function toDate(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object" && v !== null && "toDate" in v) return (v as { toDate: () => Date }).toDate();
  if (typeof v === "string" || typeof v === "number") return new Date(v);
  return null;
}

const statusColor: Record<Order["status"], string> = {
  placed: "badge-info",
  confirmed: "badge-info",
  shipped: "badge-warning",
  delivered: "badge-success",
  cancelled: "badge-danger",
  refunded: "badge-neutral",
};

const payColor: Record<Order["paymentStatus"], string> = {
  pending: "badge-warning",
  paid: "badge-success",
  failed: "badge-danger",
  refunded: "badge-neutral",
  partially_refunded: "badge-warning",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | Order["status"]>("");
  const [fromDate, setFromDate] = useState("");
  const [toDate2, setToDate2] = useState("");

  useEffect(() => {
    getAllOrders()
      .then(setOrders)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const from = fromDate ? new Date(fromDate + "T00:00:00") : null;
    const to = toDate2 ? new Date(toDate2 + "T23:59:59") : null;
    return orders.filter((o) => {
      if (status && o.status !== status) return false;
      if (search && !o.id.toLowerCase().includes(search.toLowerCase())
          && !o.shippingAddress?.name?.toLowerCase().includes(search.toLowerCase())) return false;
      if (from || to) {
        const d = toDate(o.createdAt);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
      }
      return true;
    });
  }, [orders, status, search, fromDate, toDate2]);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 20);

  const totals = useMemo(() => {
    const paid = filtered.filter((o) => o.paymentStatus === "paid");
    return {
      count: filtered.length,
      revenue: paid.reduce((s, o) => s + (o.total || 0), 0),
      paidCount: paid.length,
    };
  }, [filtered]);

  const exportCsv = () => {
    if (filtered.length === 0) return toast.error("Nothing to export");
    const header = "order_id,date,customer,phone,city,state,pincode,items,subtotal,discount,coupon,shipping,total,status,payment,courier,tracking";
    const escape = (s: unknown) => {
      const str = String(s ?? "");
      if (str.includes(",") || str.includes('"') || str.includes("\n")) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };
    const rows = filtered.map((o) => {
      const d = toDate(o.createdAt);
      return [
        o.id,
        d ? d.toISOString() : "",
        o.shippingAddress?.name || "",
        o.shippingAddress?.phone || "",
        o.shippingAddress?.city || "",
        o.shippingAddress?.state || "",
        o.shippingAddress?.pincode || "",
        o.items?.length || 0,
        o.subtotal || 0,
        o.discount || 0,
        o.couponCode || "",
        o.shipping || 0,
        o.total || 0,
        o.status,
        o.paymentStatus,
        o.courier || "",
        o.trackingNumber || "",
      ].map(escape).join(",");
    });
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearch(""); setStatus(""); setFromDate(""); setToDate2("");
  };
  const hasFilters = !!(search || status || fromDate || toDate2);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Orders</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {totals.count} matching · {totals.paidCount} paid · {formatINR(totals.revenue)} revenue
          </p>
        </div>
        <button onClick={exportCsv} className="btn-outline">
          <FiDownload /> Export CSV
        </button>
      </div>

      <div className="card mb-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <input
            className="input-field pl-10"
            placeholder="Search by order ID or customer name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          <option value="">All statuses</option>
          <option value="placed">Placed</option>
          <option value="confirmed">Confirmed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>
        <input type="date" className="input-field" value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="From date" />
        <input type="date" className="input-field" value={toDate2} onChange={(e) => setToDate2(e.target.value)} title="To date" />
        {hasFilters && (
          <button onClick={clearFilters} className="btn-outline lg:col-span-5 sm:col-span-2 sm:max-w-[140px]">
            <FiX /> Clear filters
          </button>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Order</th>
                  <th className="table-th">Customer</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">Items</th>
                  <th className="table-th">Total</th>
                  <th className="table-th">Payment</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--color-surface)]">
                    <td className="table-td">
                      <Link href={`/orders/${o.id}`} className="text-[var(--color-primary)] font-medium hover:underline">
                        #{o.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="table-td">{o.shippingAddress?.name || "—"}</td>
                    <td className="table-td text-[var(--color-text-secondary)]">{formatDate(o.createdAt)}</td>
                    <td className="table-td">{o.items?.length || 0}</td>
                    <td className="table-td font-medium">{formatINR(o.total || 0)}</td>
                    <td className="table-td">
                      <span className={`badge ${payColor[o.paymentStatus] || "badge-neutral"}`}>
                        {o.paymentStatus || "pending"}
                      </span>
                    </td>
                    <td className="table-td">
                      <span className={`badge ${statusColor[o.status] || "badge-neutral"}`}>
                        {o.status}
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
