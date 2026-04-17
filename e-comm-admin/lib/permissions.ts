import type { AdminRole } from "./types";

/**
 * Permissions matrix — defines which sidebar sections and pages each role can access.
 *
 * Roles:
 *   admin      — Full access to everything, can manage staff roles
 *   editor     — Catalog (products, categories, media, reviews), Marketing (banners, content, emails)
 *   fulfilment — Orders, returns, shipping, inventory, abandoned carts
 *   viewer     — Read-only dashboard, analytics, audit log
 */

// Pages each role can access (href paths)
const ROLE_PAGES: Record<AdminRole, string[]> = {
  admin: ["*"], // wildcard — access everything
  editor: [
    "/",
    "/products", "/products/new", "/products/",
    "/categories",
    "/master-data",
    "/inventory",
    "/reviews",
    "/questions",
    "/media",
    "/banners",
    "/announcements",
    "/content-pages",
    "/emails",
    "/search-terms",
    "/analytics",
  ],
  fulfilment: [
    "/",
    "/orders", "/orders/",
    "/returns",
    "/abandoned-carts",
    "/shipping",
    "/inventory",
    "/customers", "/customers/",
    "/analytics",
  ],
  viewer: [
    "/",
    "/analytics",
    "/audit",
    "/orders", "/orders/",
    "/products",
    "/customers",
    "/reviews",
    "/inventory",
  ],
};

/**
 * Check if a role can access a given page path.
 */
export function canAccess(role: AdminRole | "customer" | undefined, pathname: string): boolean {
  if (!role || role === "customer") return false;
  const pages = ROLE_PAGES[role as AdminRole];
  if (!pages) return false;
  if (pages.includes("*")) return true;

  return pages.some((p) => {
    if (p === pathname) return true;
    // Match dynamic routes like /orders/[id] against /orders/
    if (p.endsWith("/") && pathname.startsWith(p)) return true;
    return false;
  });
}

/**
 * Filter sidebar links based on role.
 */
export function filterNavForRole(
  groups: { label: string; links: { href: string; label: string; icon: React.ComponentType<{ size?: number }> }[] }[],
  role: AdminRole | "customer" | undefined
): typeof groups {
  if (!role || role === "customer") return [];
  if (role === "admin") return groups;

  return groups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => canAccess(role, link.href)),
    }))
    .filter((group) => group.links.length > 0);
}

/**
 * Role metadata for display.
 */
export const ROLE_META: Record<AdminRole, {
  label: string;
  description: string;
  color: string;
  badgeClass: string;
}> = {
  admin: {
    label: "Admin",
    description: "Full access — manage everything including staff roles, settings, and integrations",
    color: "var(--color-error)",
    badgeClass: "badge-danger",
  },
  editor: {
    label: "Editor",
    description: "Manage products, categories, media, banners, content pages, and reviews",
    color: "var(--color-primary)",
    badgeClass: "badge-info",
  },
  fulfilment: {
    label: "Fulfilment",
    description: "Manage orders, returns, shipping, inventory, and customer inquiries",
    color: "var(--color-accent)",
    badgeClass: "badge-success",
  },
  viewer: {
    label: "Viewer",
    description: "Read-only access to dashboard, analytics, orders, and products",
    color: "var(--color-text-secondary)",
    badgeClass: "badge-neutral",
  },
};

/**
 * Check if a role can manage other staff roles (only admin).
 */
export function canManageStaff(role: AdminRole | "customer" | undefined): boolean {
  return role === "admin";
}

/**
 * Check if a role can write/edit data (viewer cannot).
 */
export function canWrite(role: AdminRole | "customer" | undefined): boolean {
  if (!role || role === "customer") return false;
  return role !== "viewer";
}
