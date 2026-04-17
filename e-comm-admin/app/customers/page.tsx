"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { FiSearch, FiShield } from "react-icons/fi";
import { getAllOrders, getAllUsers, setUserRoleExtended } from "@/lib/firestore";
import Pagination, { usePagination } from "@/components/Pagination";
import type { Order, UserProfile, AdminRole } from "@/lib/types";
import { formatINR, formatDate } from "@/lib/format";
import { confirmDialog } from "@/components/Dialog";
import { ROLE_META } from "@/lib/permissions";

export default function CustomersPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<(Order & { id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    Promise.all([getAllUsers(), getAllOrders()])
      .then(([u, o]) => { setUsers(u); setOrders(o); })
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed"))
      .finally(() => setLoading(false));
  }, []);

  const statsByUser = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of orders) {
      const prev = map.get(o.userId) || { count: 0, total: 0 };
      map.set(o.userId, { count: prev.count + 1, total: prev.total + (o.total || 0) });
    }
    return map;
  }, [orders]);

  const filtered = users.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.displayName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.phone?.includes(q)
    );
  });

  const { page, setPage, pageSize, setPageSize, totalPages, total, paged } = usePagination(filtered, 20);

  const ALL_ROLES: (AdminRole | "customer")[] = ["customer", "admin", "editor", "fulfilment", "viewer"];

  const changeRole = async (u: UserProfile, newRole: AdminRole | "customer") => {
    if (newRole === u.role) return;
    const label = newRole === "customer" ? "Customer" : ROLE_META[newRole as AdminRole].label;
    const ok = await confirmDialog({
      title: "Change role?",
      description: `${u.displayName || u.email} will be changed to ${label}.`,
      tone: newRole === "admin" ? "warning" : "default",
      confirmLabel: `Make ${label}`,
    });
    if (!ok) return;
    try {
      await setUserRoleExtended(u.uid, newRole);
      toast.success(`${u.displayName || u.email} is now ${label}`);
      setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, role: newRole } : x)));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>Customers</h1>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">{users.length} total</p>
      </div>

      <div className="card mb-4">
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <input
            className="input-field pl-10"
            placeholder="Search by name, email, or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">No customers found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Name</th>
                  <th className="table-th">Email</th>
                  <th className="table-th">Phone</th>
                  <th className="table-th">Orders</th>
                  <th className="table-th">Lifetime Value</th>
                  <th className="table-th">Joined</th>
                  <th className="table-th">Role</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((u) => {
                  const s = statsByUser.get(u.uid) || { count: 0, total: 0 };
                  return (
                    <tr key={u.uid}>
                      <td className="table-td font-medium">
                        <Link href={`/customers/${u.uid}`} className="text-[var(--color-primary)] hover:underline">
                          {u.displayName || "—"}
                        </Link>
                      </td>
                      <td className="table-td">{u.email}</td>
                      <td className="table-td text-[var(--color-text-secondary)]">{u.phone || "—"}</td>
                      <td className="table-td">{s.count}</td>
                      <td className="table-td font-medium">{formatINR(s.total)}</td>
                      <td className="table-td text-[var(--color-text-secondary)]">{formatDate(u.createdAt)}</td>
                      <td className="table-td">
                        <div className="flex items-center gap-1.5">
                          <FiShield size={12} className="text-[var(--color-text-secondary)]" />
                          <select
                            value={u.role}
                            onChange={(e) => changeRole(u, e.target.value as AdminRole | "customer")}
                            className="text-sm font-medium bg-transparent border border-[var(--color-border)] rounded px-2 py-1 cursor-pointer hover:border-[var(--color-primary)] focus:outline-none focus:border-[var(--color-primary)]"
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r === "customer" ? "Customer" : ROLE_META[r as AdminRole].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
