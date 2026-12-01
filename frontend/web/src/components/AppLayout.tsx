import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  QrCode,
  ScrollText,
  Trophy,
  UserCog,
  TrendingUp,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth, type AuthUser } from "@/features/auth/AuthContext";
import { useNotificationSummary } from "@/features/notifications/api";
import { roleLabel, type Role } from "@/lib/roles";
import { SYSTEM_BRANDING } from "@/lib/branding";
import { RouteFallback } from "@/components/ui/RouteFallback";
import { BackToTop } from "@/components/ui/BackToTop";
import { HouseRibbon } from "@/components/ui/HouseRibbon";
import { EASE_QUINT } from "@/lib/motion";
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
      { to: "/points", label: "Points", icon: Plus },
    ],
  },
  {
    label: "Records",
    items: [
      {
        to: "/students",
        label: "Students",
        icon: Users,
        // Mirrors StudentPolicy::viewAny — students cannot list the roster.
        roles: ["admin", "house_officer", "faculty"],
      },
      { to: "/houses", label: "Houses", icon: Home },
      { to: "/events", label: "Events", icon: Calendar },
      { to: "/attendance", label: "Attendance", icon: ClipboardList },
      {
        to: "/check-in",
        label: "Check In",
        icon: QrCode,
        // Mirrors AttendancePolicy::checkIn — QR self check-in is a student action.
        roles: ["student"],
      },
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
      { to: "/analytics", label: "Analytics", icon: TrendingUp, roles: ["admin"] },
      { to: "/audit-logs", label: "Audit Logs", icon: ScrollText, roles: ["admin"] },
      { to: "/users", label: "User Accounts", icon: UserCog, roles: ["admin"] },
    ],
  },
];

const ALL_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

/* Roles stay inside the brand palette: green is the system, the Python gold
   wash marks officer authority, neutral is everything else. No new hues. */
const ROLE_BADGE_CLASSES: Record<Role, string> = {
  admin: "border-primary/30 bg-accent text-primary",
  house_officer: "border-house-python-line bg-house-python-wash text-house-python",
  faculty: "border-house-java-line bg-house-java-wash text-house-java",
  student: "border-border bg-surface-2 text-muted-foreground",
};

/** Title for the current location, based on the navigation registry. */
function titleFor(pathname: string): string {
  if (pathname === "/profile") return "Profile";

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

/**
 * The application shell.
 *
 * House Banner is a framed page rather than a floating panel: a white rail with
 * a three-colour house ribbon across its head, a paper page beside it, and one
 * green pill for the current module. The ribbon is the product's signature —
 * Java, Python and Perl in the order the houses are always listed.
 */
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const notificationsQuery = useNotificationSummary();
  const unread = notificationsQuery.data?.unread ?? 0;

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
    <div className="flex min-h-screen text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* ── Desktop rail ────────────────────────────────────────────────── */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 md:block print:hidden">
        <div className="flex h-full flex-col overflow-hidden bg-field text-field-ink">
          <div className="flex items-center gap-3 px-4 py-4">
            {/* The mark may not be recoloured, so it sits on a light plate. */}
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-tile-light">
              <img
                src={SYSTEM_BRANDING.logo}
                alt=""
                className="h-8 w-8 object-contain"
                width={32}
                height={32}
              />
            </span>
            <span className="font-display text-[1.05rem] font-bold leading-[1.1]">
              {SYSTEM_BRANDING.name}
            </span>
          </div>

          <NavList user={user} ariaLabel="Main navigation" />

          <div className="border-t border-field-2 px-3 py-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-field-2 text-xs font-bold text-field-ink"
              >
                {initialsFor(user.full_name)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold">{user.full_name}</span>
                <span className="block truncate text-[13px] text-field-dim">
                  {roleLabel(user.role)}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2.5 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-field-dim transition-colors duration-200 hover:bg-field-2 hover:text-field-ink focus-visible:outline-cisc-yellow"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main column ─────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6 print:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="app-drawer"
              aria-label="Open menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-elev-1 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <p className="truncate text-sm font-semibold">{pageTitle}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <NavLink
              to="/notifications"
              className={({ isActive }) =>
                cn(
                  "relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-transparent text-muted-foreground transition-colors duration-200 hover:border-border hover:bg-surface-2 hover:text-foreground",
                  isActive && "border-border bg-card text-foreground shadow-elev-1",
                )
              }
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unread > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold leading-none text-primary-foreground ring-2 ring-card"
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
              <span className="sr-only">
                {unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              </span>
            </NavLink>

            <span
              className={cn(
                "hidden items-center rounded-full border px-2.5 py-0.5 text-[13px] font-semibold sm:inline-flex",
                ROLE_BADGE_CLASSES[user.role],
              )}
            >
              {roleLabel(user.role)}
            </span>

            <details className="group relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full px-1 py-1 transition-colors duration-200 hover:bg-foreground/5 [&::-webkit-details-marker]:hidden">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-accent font-mono text-[11px] font-semibold text-primary ring-1 ring-primary/25"
                >
                  {initialsFor(user.full_name)}
                </span>
                <ChevronDown
                  className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
                <span className="sr-only">Account menu</span>
              </summary>

              <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-panel border border-border bg-card p-4 pt-5 shadow-elev-3">
                <HouseRibbon className="absolute inset-x-0 top-0" />
                <p className="truncate text-sm font-medium">{user.full_name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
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
                <Link
                  to="/profile"
                  className="mt-3 flex w-full items-center gap-2 rounded-full px-2 py-1.5 text-sm transition-colors hover:bg-foreground/5"
                >
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                  Profile and password
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex w-full items-center gap-2 rounded-full px-2 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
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
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-7"
          tabIndex={-1}
        >
          {/* Remounts per route: a short fade marks the navigation without
              holding the next screen back. */}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_QUINT }}
          >
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>

      </div>

      <BackToTop />

      {/* ── Mobile drawer ───────────────────────────────────────────────── */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            key="app-drawer-root"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 md:hidden"
          >
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-ink-deep/40 backdrop-blur-sm"
            />

            <motion.div
              id="app-drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: EASE_QUINT }}
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col overflow-hidden bg-field text-field-ink shadow-elev-3"
            >
              <div className="flex items-center justify-between px-4 py-4">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-tile-light">
                    <img
                      src={SYSTEM_BRANDING.logo}
                      alt=""
                      className="h-6 w-6 object-contain"
                      width={24}
                      height={24}
                    />
                  </span>
                  <span className="font-display text-base font-bold">
                    {SYSTEM_BRANDING.name}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-field-dim hover:bg-field-2 hover:text-field-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <NavList
                user={user}
                ariaLabel="Main navigation (mobile)"
                onNavigate={() => setDrawerOpen(false)}
              />

              <div className="border-t border-field-2 p-3">
                <p className="truncate text-sm font-medium">{user.full_name}</p>
                <p className="truncate text-[13px] text-field-dim">{user.email}</p>
                <span
                  className={cn(
                    "mt-2 inline-flex items-center rounded-full border px-2 py-0.5 text-[13px] font-semibold",
                    ROLE_BADGE_CLASSES[user.role],
                  )}
                >
                  {roleLabel(user.role)}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-3 flex w-full items-center gap-2 rounded-full px-2 py-1.5 text-sm text-field-dim transition-colors hover:bg-field-2 hover:text-field-ink"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
    <nav aria-label={ariaLabel} className="flex-1 space-y-4 overflow-y-auto pb-3">
      {NAV_SECTIONS.map((section) => {
        const items = section.items.filter((item) => !item.roles || item.roles.includes(user.role));

        if (items.length === 0) return null;

        return (
          <div key={section.label}>
            <p className="px-4 pb-1 text-[13px] font-semibold text-field-dim">
              {section.label}
            </p>
            <ul>
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group flex min-h-9 items-center gap-3 border-l-[3px] py-1.5 pl-[13px] pr-3 text-[0.9375rem] transition-colors duration-150 focus-visible:-outline-offset-2 focus-visible:outline-cisc-yellow",
                        isActive
                          ? "border-cisc-yellow bg-field-2 font-semibold text-white"
                          : "border-transparent text-field-ink/85 hover:bg-field-2 hover:text-white",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn("h-4 w-4 shrink-0", isActive ? "text-cisc-yellow" : "text-field-dim")}
                          aria-hidden="true"
                        />
                        {item.label}
                      </>
                    )}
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
