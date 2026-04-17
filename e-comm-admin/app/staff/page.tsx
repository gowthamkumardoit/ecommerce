"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  FiShield, FiSearch, FiUserPlus, FiEdit2, FiTrash2,
  FiCheck, FiX, FiMail, FiUser, FiAlertCircle,
} from "react-icons/fi";
import { getAllUsers, setUserRoleExtended } from "@/lib/firestore";
import { useAuth } from "@/lib/auth-context";
import { confirmDialog, promptDialog } from "@/components/Dialog";
import { ROLE_META, canManageStaff } from "@/lib/permissions";
import type { UserProfile, AdminRole } from "@/lib/types";
import { formatDate } from "@/lib/format";

const ALL_ROLES: AdminRole[] = ["admin", "editor", "fulfilment", "viewer"];

export default function StaffPage() {
  const { userProfile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<AdminRole>("viewer");

  const isAdmin = canManageStaff(userProfile?.role);

  useEffect(() => {
    getAllUsers()
      .then(setUsers)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Failed to load users"))
      .finally(() => setLoading(false));
  }, []);

  // Staff = users with admin roles
  const staffMembers = users.filter((u) =>
    ALL_ROLES.includes(u.role as AdminRole)
  );

  const nonStaff = users.filter(
    (u) => !ALL_ROLES.includes(u.role as AdminRole)
  );

  const filteredStaff = staffMembers.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.displayName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const handleChangeRole = async (user: UserProfile, newRole: AdminRole) => {
    if (user.uid === userProfile?.uid && newRole !== "admin") {
      const ok = await confirmDialog({
        title: "Demote yourself?",
        description: "You are about to change your own role. You may lose access to this page.",
        tone: "warning",
        confirmLabel: "Yes, change my role",
      });
      if (!ok) return;
    }

    try {
      await setUserRoleExtended(user.uid, newRole);
      toast.success(`${user.displayName || user.email} is now ${ROLE_META[newRole].label}`);
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, role: newRole } : u))
      );
      setEditingUser(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  const handleAddStaff = async () => {
    const email = await promptDialog({
      title: "Add Staff Member",
      description: "Enter the email of the user you want to add as staff. They must already have an account.",
      placeholder: "staff@example.com",
      confirmLabel: "Next",
    });
    if (!email) return;

    const user = users.find((u) => u.email?.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      toast.error("No user found with that email. They need to sign up first.");
      return;
    }
    if (ALL_ROLES.includes(user.role as AdminRole)) {
      toast.error(`${user.email} is already a staff member (${user.role})`);
      return;
    }

    setEditingUser(user.uid);
    setSelectedRole("viewer");
  };

  const handleRemoveStaff = async (user: UserProfile) => {
    if (user.uid === userProfile?.uid) {
      toast.error("You cannot remove yourself from staff");
      return;
    }

    const ok = await confirmDialog({
      title: "Remove staff member?",
      description: `${user.displayName || user.email} will be changed back to a customer and lose all admin access.`,
      tone: "warning",
      confirmLabel: "Remove",
    });
    if (!ok) return;

    try {
      await setUserRoleExtended(user.uid, "customer");
      toast.success(`${user.displayName || user.email} removed from staff`);
      setUsers((prev) =>
        prev.map((u) => (u.uid === user.uid ? { ...u, role: "customer" as UserProfile["role"] } : u))
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center max-w-md">
          <FiAlertCircle size={48} className="mx-auto mb-4 text-[var(--color-error)]" />
          <h1 className="text-2xl font-bold mb-2" style={{ fontFamily: "var(--font-playfair)" }}>
            Access Denied
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Only administrators can manage staff accounts and permissions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
            Staff & Permissions
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {staffMembers.length} staff member{staffMembers.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button onClick={handleAddStaff} className="btn-primary">
          <FiUserPlus size={16} /> Add Staff
        </button>
      </div>

      {/* Role legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {ALL_ROLES.map((role) => {
          const meta = ROLE_META[role];
          const count = staffMembers.filter((u) => u.role === role).length;
          return (
            <div key={role} className="card flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
              >
                <FiShield size={18} style={{ color: meta.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{meta.label}</span>
                  <span className="text-xs text-[var(--color-text-secondary)]">{count}</span>
                </div>
                <p className="text-[10px] text-[var(--color-text-secondary)] mt-0.5 leading-snug">
                  {meta.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search */}
      <div className="card mb-4">
        <div className="relative">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <input
            className="input-field pl-10"
            placeholder="Search staff by name, email, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Staff table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[var(--color-text-secondary)]">Loading...</div>
        ) : filteredStaff.length === 0 ? (
          <div className="p-8 text-center">
            <FiShield size={32} className="mx-auto text-[var(--color-border)] mb-3" />
            <p className="text-sm text-[var(--color-text-secondary)]">
              {search ? "No staff members match your search." : "No staff members yet. Click \"Add Staff\" to get started."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Member</th>
                  <th className="table-th">Email</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Joined</th>
                  <th className="table-th">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((u) => {
                  const meta = ROLE_META[u.role as AdminRole] || ROLE_META.viewer;
                  const isEditing = editingUser === u.uid;
                  const isSelf = u.uid === userProfile?.uid;

                  return (
                    <tr key={u.uid}>
                      {/* Name + avatar */}
                      <td className="table-td">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold"
                            style={{ backgroundColor: meta.color }}
                          >
                            {(u.displayName || u.email || "?").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-sm flex items-center gap-1.5">
                              {u.displayName || "—"}
                              {isSelf && (
                                <span className="text-[10px] bg-[var(--color-primary)]/10 text-[var(--color-primary)] px-1.5 py-0.5 rounded">
                                  You
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="table-td">
                        <div className="flex items-center gap-1.5 text-sm text-[var(--color-text-secondary)]">
                          <FiMail size={12} />
                          {u.email}
                        </div>
                      </td>

                      {/* Role */}
                      <td className="table-td">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={selectedRole}
                              onChange={(e) => setSelectedRole(e.target.value as AdminRole)}
                              className="input-field py-1! text-sm"
                            >
                              {ALL_ROLES.map((r) => (
                                <option key={r} value={r}>{ROLE_META[r].label}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleChangeRole(u, selectedRole)}
                              className="p-1.5 rounded bg-[var(--color-success)]/10 text-[var(--color-success)] hover:bg-[var(--color-success)]/20"
                              title="Save"
                            >
                              <FiCheck size={14} />
                            </button>
                            <button
                              onClick={() => setEditingUser(null)}
                              className="p-1.5 rounded bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border)]"
                              title="Cancel"
                            >
                              <FiX size={14} />
                            </button>
                          </div>
                        ) : (
                          <span className={`badge ${meta.badgeClass}`}>
                            <FiShield size={10} className="mr-1" />
                            {meta.label}
                          </span>
                        )}
                      </td>

                      {/* Joined */}
                      <td className="table-td text-sm text-[var(--color-text-secondary)]">
                        {formatDate(u.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="table-td">
                        {!isEditing && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => { setEditingUser(u.uid); setSelectedRole(u.role as AdminRole); }}
                              className="p-1.5 rounded hover:bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
                              title="Change role"
                            >
                              <FiEdit2 size={14} />
                            </button>
                            {!isSelf && (
                              <button
                                onClick={() => handleRemoveStaff(u)}
                                className="p-1.5 rounded hover:bg-[var(--color-error)]/10 text-[var(--color-text-secondary)] hover:text-[var(--color-error)]"
                                title="Remove from staff"
                              >
                                <FiTrash2 size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invite new user hint */}
      <div className="mt-6 card flex items-start gap-3">
        <FiUser size={18} className="text-[var(--color-text-secondary)] mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium">Need to add someone new?</p>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Ask them to sign up at your storefront first, then come back here and click &quot;Add Staff&quot; with their email.
            You can also change any existing customer&apos;s role from the <a href="/customers" className="text-[var(--color-primary)] hover:underline">Customers</a> page.
          </p>
        </div>
      </div>
    </div>
  );
}
