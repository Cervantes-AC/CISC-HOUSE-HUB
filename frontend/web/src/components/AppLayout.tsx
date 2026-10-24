import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth, type AuthUser } from "@/features/auth/AuthContext";
import {
  LayoutDashboard,
  Users,
  Home,
  Calendar,
  ClipboardList,
  Trophy,
  BarChart3,
  Megaphone,
  Bell,
  ScrollText,
  LogOut,
} from "lucide-react";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: AuthUser["role"][];
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/students", label: "Students", icon: Users },
  { to: "/houses", label: "Houses", icon: Home },
  { to: "/events", label: "Events", icon: Calendar },
  { to: "/attendance", label: "Attendance", icon: ClipboardList },
  { to: "/rankings", label: "Rankings", icon: Trophy },
  { to: "/reports", label: "Reports", icon: BarChart3, roles: ["admin", "house_officer", "faculty"] },
  { to: "/announcements", label: "Announcements", icon: Megaphone },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/audit-logs", label: "Audit Logs", icon: ScrollText, roles: ["admin"] },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const visibleItems = user
    ? NAV_ITEMS.filter(
        (item) => !item.roles || item.roles.includes(user.role),
      )
    : [];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Skip-to-content link — visible on focus for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* Sidebar — hidden on mobile, shown on md+ */}
      <aside className="hidden w-56 flex-col border-r border-border bg-muted/30 p-4 md:flex" role="complementary" aria-label="Sidebar">
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            C
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">CISC House Hub</p>
            <p className="text-xs text-muted-foreground">Management</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1" role="navigation" aria-label="Main navigation">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="mt-4 border-t border-border pt-4">
            <p className="truncate text-xs font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.role}</p>
            <button
              onClick={handleLogout}
              aria-label="Sign out of CISC House Hub"
              className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-border px-4 py-3 md:hidden" role="banner">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-primary text-xs font-bold text-primary-foreground">
              C
            </div>
            <span className="text-sm font-semibold">CISC House Hub</span>
          </div>
          {user && (
            <button onClick={handleLogout} aria-label="Sign out" className="text-xs text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Sign out
            </button>
          )}
        </header>

        <main id="main-content" role="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6" tabIndex={-1}>
          <Outlet />
        </main>

        <footer className="border-t border-border py-4" role="contentinfo">
          <p className="text-center text-xs text-muted-foreground">
            Java · Python · Perl — all times shown in Asia/Manila.
          </p>
        </footer>
      </div>
    </div>
  );
}
