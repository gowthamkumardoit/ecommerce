"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiArrowLeft, FiShield } from "react-icons/fi";
import { getAllOrders, getUserProfile, setUserRoleExtended } from "@/lib/firestore";
import type { Order, UserProfile, AdminRole } from "@/lib/types";
import { formatINR, formatDateTime, formatDate } from "@/lib/format";
import Pagination, { usePagination } from "@/components/Pagination";

const ROLES: (AdminRole | "customer")[] = ["customer", "admin", "editor", "fulfilment", "viewer"];
const STATUS_BADGE: Record<Order["status"], string> = {
  placed: "badge-info",
  confirmed: "badge-info",
  shipped: "badge-warning",
  delivered: "badge-success",
  cancelled: "badge-danger",
  refunded: "badge-neutral",
};

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [u, all] = await Promise.all([getUserProfile(id), getAllOrders()]);
        setUser(u);
        setOrders(all.filter((o) => o.userId === id));
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(orders, 10);

  const stats = useMemo(() => {
    const total = orders.reduce((s, o) => s + (o.total || 0), 0);
    const paid = orders.filter((o) => o.paymentStatus === "paid");
    const paidTotal = paid.reduce((s, o) => s + (o.total || 0), 0);
    return { total, count: orders.length, paidTotal, paidCount: paid.length };
  }, [orders]);

  const changeRole = async (role: AdminRole | "customer") => {
    if (!user) return;
    try {
      await setUserRoleExtended(user.uid, role);
      setUser({ ...user, role: role as UserProfile["role"] });
      toast.success(`Role → ${role}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  if (loading) return <div className="p-8 text-center text-sm">Loading…</div>;
  if (!user) return <div className="p-8 text-center text-sm">Customer not found.</div>;

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Link href="/customers" className="btn-outline !px-2"><FiArrowLeft /></Link>
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>{user.displayName || user.email}</h1>
          <p className="text-xs text-[var(--color-text-secondary)]">{user.email} · joined {formatDate(user.createdAt)}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-4 mb-6">
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Paid Revenue</div>
          <div className="text-2xl font-bold mt-1">{formatINR(stats.paidTotal)}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Orders</div>
          <div className="text-2xl font-bold mt-1">{stats.count}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Paid Orders</div>
          <div className="text-2xl font-bold mt-1">{stats.paidCount}</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">Avg Order</div>
          <div className="text-2xl font-bold mt-1">{formatINR(stats.paidCount ? stats.paidTotal / stats.paidCount : 0)}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-0 overflow-hidden">
          <div className="p-4 border-b border-[var(--color-border)] font-semibold">Order History</div>
          {orders.length === 0 ? (
            <div className="p-4 text-sm text-[var(--color-text-secondary)]">No orders yet.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Order</th>
                  <th className="table-th">Date</th>
                  <th className="table-th">Total</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((o) => (
                  <tr key={o.id}>
                    <td className="table-td"><Link className="text-[var(--color-primary)] hover:underline" href={`/orders/${o.id}`}>#{o.id.slice(0, 8)}</Link></td>
                    <td className="table-td text-[var(--color-text-secondary)]">{formatDateTime(o.createdAt)}</td>
                    <td className="table-td">{formatINR(o.total || 0)}</td>
                    <td className="table-td"><span className={`badge ${STATUS_BADGE[o.status] || "badge-neutral"}`}>{o.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {total > 0 && (
            <Pagination
              page={page} totalPages={totalPages} total={total} pageSize={pageSize}
              onPageChange={setPage} onPageSizeChange={setPageSize}
            />
          )}
        </div>

        <div className="space-y-6">
          <div className="card">
            <div className="flex items-center gap-2 mb-3"><FiShield /> <h2 className="font-semibold">Role</h2></div>
            <select className="input-field" value={user.role} onChange={(e) => changeRole(e.target.value as AdminRole | "customer")}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {user.addresses && user.addresses.length > 0 && (
            <div className="card">
              <h2 className="font-semibold mb-3">Addresses</h2>
              <ul className="space-y-3 text-sm">
                {user.addresses.map((a) => (
                  <li key={a.id} className="border-l-2 border-[var(--color-border)] pl-3">
                    <div className="font-medium">{a.name}</div>
                    <div className="text-xs text-[var(--color-text-secondary)]">{a.phone}</div>
                    <div>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</div>
                    <div>{a.city}, {a.state} {a.pincode}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
