import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ScrollText,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth, type AuthUser } from "@/features/auth/AuthContext";
import { roleLabel, type Role } from "@/lib/roles";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** When set, the item is only offered to these roles. */
  roles?: Role[];
}

const NAV_SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/rankings", label: "Rankings", icon: Trophy },
    ],
  },
  {
    label: "Records",
    items: [
      { to: "/students", label: "Students", icon: Users },
      { to: "/houses", label: "Houses", icon: Home },
      { to: "/events", label: "Events", icon: Calendar },
      { to: "/attendance", label: "Attendance", icon: ClipboardList },
    ],
  },
  {
    label: "Communication",
    items: [
      { to: "/announcements", label: "Announcements", icon: Megaphone },
      { to: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        to: "/reports",
        label: "Reports",
        icon: BarChart3,
        roles: ["admin", "house_officer", "faculty"],
      },
      { to: "/audit-logs", label: "Audit Logs", icon: ScrollText, roles: ["admin"] },
    ],
  },
];

const ALL_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

const ROLE_BADGE_CLASSES: Record<Role, string> = {
  admin: "border-primary/30 bg-primary/10 text-primary",
  house_officer: "border-amber-500/40 bg-amber-500/10 text-amber-700",
  faculty: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700",
  student: "border-border bg-muted text-muted-foreground",
};

/** Title for the current location, based on the navigation registry. */
function titleFor(pathname: string): string {
  const match = ALL_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );

  return match?.label ?? "Dashboard";
}

function initialsFor(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "");

  return letters.join("") || "?";
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The drawer is a mobile-only surface: close it on navigation and on Escape,
  // and stop the page behind it from scrolling while it is open.
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  // The route guard guarantees a user; this covers the moment between logout
  // clearing state and the redirect above.
  if (!user) return null;

  const pageTitle = titleFor(location.pathname);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-muted/30 md:flex">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-border">
            <img
              src={SYSTEM_BRANDING.logo}
              alt=""
              className="h-7 w-7 object-contain"
              width={28}
              height={28}
            />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold">{SYSTEM_BRANDING.name}</span>
            <span className="block text-xs text-muted-foreground">Management system</span>
          </span>
        </div>

        <NavList user={user} ariaLabel="Main navigation" />

        <div className="border-t border-border p-3">
          <p className="truncate text-xs font-medium">{user.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <span
            className={cn(
              "mt-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[0.7rem] font-medium",
              ROLE_BADGE_CLASSES[user.role],
            )}
          >
            {roleLabel(user.role)}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Main column ─────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="app-drawer"
              aria-label="Open menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden md:block">
              <ol className="flex items-center gap-1.5 text-sm">
                <li className="text-muted-foreground">Home</li>
                <li aria-hidden="true" className="text-muted-foreground">
                  <ChevronRight className="h-3.5 w-3.5" />
                </li>
                <li aria-current="page" className="font-medium">
                  {pageTitle}
                </li>
              </ol>
            </nav>

            <p className="truncate text-sm font-semibold md:hidden">{pageTitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <NavLink
              to="/notifications"
              className={({ isActive }) =>
                cn(
                  "relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  isActive && "bg-accent text-foreground",
                )
              }
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              <span className="sr-only">Notifications</span>
            </NavLink>

            <span
              className={cn(
                "hidden items-center rounded-full border px-2.5 py-0.5 text-xs font-medium sm:inline-flex",
                ROLE_BADGE_CLASSES[user.role],
              )}
            >
              {roleLabel(user.role)}
            </span>

            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-accent [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                >
                  {initialsFor(user.full_name)}
                </span>
                <span className="hidden max-w-[10rem] text-left text-sm leading-tight sm:block">
                  <span className="block truncate font-medium">{user.full_name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {roleLabel(user.role)}
                  </span>
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">Account menu</span>
              </summary>

              <div className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-border bg-card p-3 shadow-lg">
                <p className="truncate text-sm font-medium">{user.full_name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between gap-2">
                    <dt>Role</dt>
                    <dd className="font-medium text-foreground">{roleLabel(user.role)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Account</dt>
                    <dd className="font-medium text-foreground">
                      {user.is_active ? "Active" : "Pending activation"}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6"
          tabIndex={-1}
        >
          <Outlet />
        </main>

        <footer className="border-t border-border py-4">
          <p className="text-center text-xs text-muted-foreground">
            {SYSTEM_BRANDING.name} · Java · Python · Perl · Times shown in Asia/Manila
          </p>
        </footer>
      </div>

      {/* ── Mobile drawer ───────────────────────────────────────────────── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-foreground/40"
          />

          <div
            id="app-drawer"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-border bg-background shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-4">
              <span className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white ring-1 ring-border">
                  <img
                    src={SYSTEM_BRANDING.logo}
                    alt=""
                    className="h-6 w-6 object-contain"
                    width={24}
                    height={24}
                  />
                </span>
                <span className="text-sm font-semibold">{SYSTEM_BRANDING.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <NavList
              user={user}
              ariaLabel="Main navigation (mobile)"
              onNavigate={() => setDrawerOpen(false)}
            />

            <div className="border-t border-border p-3">
              <p className="truncate text-sm font-medium">{user.full_name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              <span
                className={cn(
                  "mt-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[0.7rem] font-medium",
                  ROLE_BADGE_CLASSES[user.role],
                )}
              >
                {roleLabel(user.role)}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface NavListProps {
  user: AuthUser;
  ariaLabel: string;
  onNavigate?: () => void;
}

function NavList({ user, ariaLabel, onNavigate }: NavListProps) {
  return (
    <nav aria-label={ariaLabel} className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter(
          (item) => !item.roles || item.roles.includes(user.role),
        );

        if (items.length === 0) return null;

        return (
          <div key={section.label}>
            <p className="px-2 pb-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {section.label}
            </p>
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-primary font-medium text-primary-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground",
                      )
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
