"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  FiPackage, FiShoppingCart, FiUsers, FiDollarSign,
  FiTrendingUp, FiActivity, FiRadio, FiAlertTriangle,
  FiArrowUpRight, FiArrowDownRight, FiClock,
} from "react-icons/fi";
import {
  onOrdersSnapshot,
  onProductsSnapshot,
  onUsersSnapshot,
  onAuditSnapshot,
} from "@/lib/realtime";
import type { Order, Product, UserProfile, AuditLog } from "@/lib/types";
import { formatINR, formatDate, formatDateTime } from "@/lib/format";
import toast from "react-hot-toast";

const statusColor: Record<Order["status"], string> = {
  placed: "badge-info",
  confirmed: "badge-info",
  shipped: "badge-warning",
  delivered: "badge-success",
  cancelled: "badge-danger",
  refunded: "badge-neutral",
};

function timeAgo(value: unknown): string {
  let d: Date;
  if (value instanceof Date) d = value;
  else if (typeof value === "object" && value !== null && "toDate" in value) {
    d = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === "string" || typeof value === "number") {
    d = new Date(value);
  } else {
    return "";
  }
  if (isNaN(d.getTime())) return "";
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return formatDate(value);
}

export default function DashboardPage() {
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [products, setProducts] = useState<(Product & { id: string })[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activity, setActivity] = useState<(AuditLog & { id: string })[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const prevOrderCountRef = useRef(0);

  // Flash animation on new data
  const triggerPulse = useCallback(() => {
    setPulseKey((k) => k + 1);
    setLastUpdate(new Date());
  }, []);

  useEffect(() => {
    const unsubs: (() => void)[] = [];

    try {
      // Real-time orders
      unsubs.push(
        onOrdersSnapshot((data) => {
          // Notify on genuinely new orders (not initial load)
          if (prevOrderCountRef.current > 0 && data.length > prevOrderCountRef.current) {
            const newOrder = data[0];
            const name = newOrder.shippingAddress?.name || "Customer";
            toast.success(`New order from ${name} — ${formatINR(newOrder.total || 0)}`, {
              duration: 5000,
              icon: "🛒",
            });
          }
          prevOrderCountRef.current = data.length;
          setOrders(data);
          setConnected(true);
          triggerPulse();
        }, 50)
      );

      // Real-time products
      unsubs.push(
        onProductsSnapshot((data) => {
          setProducts(data);
          triggerPulse();
        })
      );

      // Real-time users
      unsubs.push(
        onUsersSnapshot((data) => {
          setUsers(data);
          triggerPulse();
        })
      );

      // Real-time audit logs
      unsubs.push(
        onAuditSnapshot((data) => {
          setActivity(data);
          triggerPulse();
        }, 15)
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to connect to real-time data");
    }

    return () => unsubs.forEach((u) => u());
  }, [triggerPulse]);

  // Derived metrics
  const revenue = orders
    .filter((o) => o.paymentStatus === "paid")
    .reduce((sum, o) => sum + (o.total || 0), 0);
  const lowStockProducts = products.filter((p) => (p.stock ?? 0) < (p.lowStockThreshold ?? 5));
  const outOfStockProducts = products.filter((p) => (p.stock ?? 0) === 0);
  const customers = users.filter((u) => u.role === "customer").length;

  // Today's metrics
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayOrders = orders.filter((o) => {
    const d = o.createdAt instanceof Date
      ? o.createdAt
      : typeof o.createdAt === "object" && o.createdAt && "toDate" in o.createdAt
        ? (o.createdAt as { toDate: () => Date }).toDate()
        : new Date(o.createdAt as string);
    return d >= today;
  });
  const todayRevenue = todayOrders
    .filter((o) => o.paymentStatus === "paid")
    .reduce((sum, o) => sum + (o.total || 0), 0);

  // Orders by status
  const pendingOrders = orders.filter((o) => o.status === "placed" || o.status === "confirmed").length;
  const shippedOrders = orders.filter((o) => o.status === "shipped").length;

  const loading = !connected && !error;

  const cards = [
    {
      label: "Total Revenue",
      value: formatINR(revenue),
      sub: `Today: ${formatINR(todayRevenue)}`,
      icon: FiDollarSign,
      color: "var(--color-primary)",
      trend: todayOrders.length > 0 ? "up" : null,
    },
    {
      label: "Orders",
      value: orders.length,
      sub: `Today: ${todayOrders.length} | Pending: ${pendingOrders}`,
      icon: FiShoppingCart,
      color: "var(--color-accent)",
      trend: todayOrders.length > 0 ? "up" : null,
    },
    {
      label: "Products",
      value: products.length,
      sub: outOfStockProducts.length > 0
        ? `${outOfStockProducts.length} out of stock`
        : `${lowStockProducts.length} low stock`,
      icon: FiPackage,
      color: "var(--color-secondary-dark)",
      trend: outOfStockProducts.length > 0 ? "down" : null,
    },
    {
      label: "Customers",
      value: customers,
      sub: `${users.length} total users`,
      icon: FiUsers,
      color: "var(--color-primary-light)",
      trend: null,
    },
  ];

  return (
    <div>
      {/* Header with live indicator */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
            Dashboard
          </h1>
          <p className="text-[var(--color-text-secondary)] text-sm mt-1">
            Real-time overview of your store.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdate && (
            <span className="text-[10px] text-[var(--color-text-secondary)] hidden sm:inline">
              <FiClock size={10} className="inline mr-1" />
              Updated {timeAgo(lastUpdate)}
            </span>
          )}
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
            connected
              ? "bg-[var(--color-success)]/10 text-[var(--color-success)]"
              : loading
                ? "bg-[var(--color-warning)]/10 text-[var(--color-warning)]"
                : "bg-[var(--color-error)]/10 text-[var(--color-error)]"
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              connected ? "bg-[var(--color-success)] animate-pulse" : loading ? "bg-[var(--color-warning)] animate-pulse" : "bg-[var(--color-error)]"
            }`} />
            <FiRadio size={12} />
            {connected ? "Live" : loading ? "Connecting..." : "Disconnected"}
          </div>
        </div>
      </div>

      {error && (
        <div className="card mb-4" style={{ borderColor: "var(--color-error)" }}>
          <p className="text-sm text-[var(--color-error)]">{error}</p>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Ensure Firebase env vars are set in <code>.env.local</code> and this account has an admin profile.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div key={pulseKey} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className="card transition-all hover:shadow-md">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {c.label}
              </span>
              <c.icon size={18} style={{ color: c.color }} />
            </div>
            <div className="flex items-end gap-2">
              <div className="text-2xl font-bold">{loading ? "—" : c.value}</div>
              {c.trend === "up" && (
                <FiArrowUpRight size={16} className="text-[var(--color-success)] mb-1" />
              )}
              {c.trend === "down" && (
                <FiArrowDownRight size={16} className="text-[var(--color-error)] mb-1" />
              )}
            </div>
            {!loading && c.sub && (
              <p className="text-[10px] text-[var(--color-text-secondary)] mt-1">{c.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* Stock alerts */}
      {lowStockProducts.length > 0 && (
        <div className="card mb-6 flex items-center gap-3" style={{ borderColor: "var(--color-warning)" }}>
          <FiAlertTriangle size={20} style={{ color: "var(--color-warning)" }} />
          <div className="flex-1 text-sm">
            <strong>{lowStockProducts.length}</strong> product{lowStockProducts.length === 1 ? "" : "s"} running low on stock.
            {outOfStockProducts.length > 0 && (
              <span className="text-[var(--color-error)] ml-1">
                ({outOfStockProducts.length} out of stock)
              </span>
            )}
          </div>
          <Link href="/inventory" className="btn-outline">View</Link>
        </div>
      )}

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Live Orders Feed */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Live Orders</h2>
              {connected && (
                <span className="w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse" title="Real-time" />
              )}
            </div>
            <Link href="/orders" className="text-xs text-[var(--color-primary)] hover:underline">
              View all →
            </Link>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin w-6 h-6 border-3 border-[var(--color-primary)] border-t-transparent rounded-full" />
            </div>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)] py-4">No orders yet. They&apos;ll appear here in real-time.</p>
          ) : (
            <div className="overflow-x-auto -mx-5">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-th">Order</th>
                    <th className="table-th">Customer</th>
                    <th className="table-th">Total</th>
                    <th className="table-th">Status</th>
                    <th className="table-th">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 10).map((o, i) => (
                    <tr
                      key={o.id}
                      className={i === 0 && todayOrders.includes(o) ? "bg-[var(--color-success)]/[0.03]" : ""}
                    >
                      <td className="table-td">
                        <Link href={`/orders/${o.id}`} className="text-[var(--color-primary)] hover:underline font-medium">
                          #{o.id.slice(0, 8)}
                        </Link>
                      </td>
                      <td className="table-td text-[var(--color-text-secondary)]">
                        {o.shippingAddress?.name || "—"}
                      </td>
                      <td className="table-td font-medium">{formatINR(o.total || 0)}</td>
                      <td className="table-td">
                        <span className={`badge ${statusColor[o.status] || "badge-neutral"}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="table-td text-xs text-[var(--color-text-secondary)]">
                        {timeAgo(o.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Today's stats bar */}
          {!loading && todayOrders.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center gap-6 text-xs text-[var(--color-text-secondary)]">
              <span><strong className="text-[var(--color-text-primary)]">{todayOrders.length}</strong> orders today</span>
              <span><strong className="text-[var(--color-text-primary)]">{formatINR(todayRevenue)}</strong> revenue today</span>
              <span><strong className="text-[var(--color-text-primary)]">{shippedOrders}</strong> in transit</span>
            </div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="space-y-6">
          {/* Quick stock overview */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Stock Watch</h2>
              <Link href="/inventory" className="text-xs text-[var(--color-primary)] hover:underline">
                Manage →
              </Link>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin w-5 h-5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" />
              </div>
            ) : products.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">No products yet.</p>
            ) : (
              <ul className="space-y-2">
                {[...products]
                  .sort((a, b) => (a.stock || 0) - (b.stock || 0))
                  .slice(0, 6)
                  .map((p) => (
                    <li key={p.id} className="flex items-center justify-between text-sm">
                      <Link href={`/products/${p.id}`} className="truncate hover:text-[var(--color-primary)] flex-1 mr-2">
                        {p.name}
                      </Link>
                      <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded ${
                        (p.stock ?? 0) === 0
                          ? "bg-[var(--color-error)]/10 text-[var(--color-error)]"
                          : (p.stock ?? 0) < (p.lowStockThreshold ?? 5)
                            ? "bg-[var(--color-warning)]/10 text-[var(--color-warning)]"
                            : "bg-[var(--color-surface)] text-[var(--color-text-secondary)]"
                      }`}>
                        {(p.stock ?? 0) === 0 ? "Out" : `${p.stock} left`}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          {/* Live Activity Feed */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FiActivity size={14} />
                <h2 className="font-semibold">Live Activity</h2>
                {connected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" />
                )}
              </div>
              <Link href="/audit" className="text-xs text-[var(--color-primary)] hover:underline">
                View all →
              </Link>
            </div>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <div className="animate-spin w-5 h-5 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" />
              </div>
            ) : activity.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">No activity yet.</p>
            ) : (
              <ul className="space-y-3 text-xs">
                {activity.map((a) => (
                  <li key={a.id} className="flex gap-2">
                    <div className="w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]/30 mt-1" style={{ minHeight: "100%" }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2">
                        <code className="text-[var(--color-text-primary)] font-medium">{a.action}</code>
                        <span className="text-[var(--color-text-secondary)] whitespace-nowrap">{timeAgo(a.createdAt)}</span>
                      </div>
                      <div className="text-[var(--color-text-secondary)] truncate">{a.actorEmail}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Order status breakdown */}
          {!loading && orders.length > 0 && (
            <div className="card">
              <h2 className="font-semibold mb-3">Order Status</h2>
              <div className="space-y-2">
                {(["placed", "confirmed", "shipped", "delivered", "cancelled"] as const).map((status) => {
                  const count = orders.filter((o) => o.status === status).length;
                  const pct = Math.round((count / orders.length) * 100);
                  return (
                    <div key={status} className="flex items-center gap-2">
                      <span className="text-xs capitalize text-[var(--color-text-secondary)] w-20">{status}</span>
                      <div className="flex-1 bg-[var(--color-surface)] rounded-full h-2">
                        <div
                          className="h-2 rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              status === "delivered" ? "var(--color-success)"
                                : status === "cancelled" ? "var(--color-error)"
                                  : status === "shipped" ? "var(--color-warning)"
                                    : "var(--color-primary)",
                          }}
                        />
                      </div>
                      <span className="text-xs text-[var(--color-text-secondary)] w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
