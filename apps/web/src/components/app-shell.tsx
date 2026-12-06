"use client";

import type { UserRole } from "@acadia/types";
import { Badge, Button, Skeleton, useToast } from "@acadia/ui";
import { cn } from "cn";
import {
  Bell,
  BookOpenText,
  Building2,
  ChartNoAxesColumn,
  ClipboardCheck,
  Cpu,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Network,
  Orbit,
  ScrollText,
  Settings2,
  Sparkles,
  Target,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { timeAgo } from "@/lib/format";
import { MOCK_NOTIFICATIONS, type NotificationItem } from "@/lib/mock-data";
import { navItems, resolveLink, ROLE_LABEL, roleHome } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { Wordmark } from "./logo";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  copilot: Sparkles,
  documents: FileText,
  knowledge: Network,
  assessments: ClipboardCheck,
  diagnostics: ChartNoAxesColumn,
  grievances: MessageSquareText,
  twin: Orbit,
  placement: Target,
  students: GraduationCap,
  users: Users,
  academics: Building2,
  settings: Settings2,
  jobs: Cpu,
  audit: ScrollText,
};

const GROUPS: { label: string; keys: string[] }[] = [
  { label: "Overview", keys: ["dashboard", "twin"] },
  {
    label: "Learning",
    keys: ["copilot", "documents", "knowledge", "assessments", "diagnostics"],
  },
  { label: "Campus", keys: ["grievances", "placement", "students"] },
  {
    label: "Administration",
    keys: ["users", "academics", "settings", "jobs", "audit"],
  },
];

function Sidebar({
  role,
  onNavigate,
}: {
  role: UserRole;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = navItems(role);
  const home = roleHome(role);
  return (
    <nav
      aria-label="Main"
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4"
    >
      {GROUPS.map((g) => {
        const list = items.filter((i) => g.keys.includes(i.key));
        if (list.length === 0) return null;
        return (
          <div key={g.label}>
            <p className="px-3 pb-1.5 text-xs font-medium text-ink-3">
              {g.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {list.map((i) => {
                const Icon = ICONS[i.key] ?? BookOpenText;
                const active =
                  i.href === home
                    ? pathname === home
                    : pathname === i.href || pathname.startsWith(`${i.href}/`);
                return (
                  <li key={i.key}>
                    <Link
                      href={i.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                        active
                          ? "bg-brand-soft font-medium text-brand-text"
                          : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                      )}
                    >
                      <Icon
                        size={17}
                        aria-hidden
                        strokeWidth={active ? 2.2 : 1.8}
                      />
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

// notifications
function NotificationBell() {
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // TODO: <Fetch notifications feed from GET /api/v1/notifications?pageSize=10>
  const [items, setItems] = useState<NotificationItem[]>(MOCK_NOTIFICATIONS);
  const loading = false;
  const unread = items.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) =>
      !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function openItem(n: NotificationItem) {
    setOpen(false);
    if (!n.read) {
      // TODO: <Mark notification read via POST /api/v1/notifications/${n.id}/read>
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)),
      );
    }
    const target = resolveLink(n.link, user.role);
    if (target) router.push(target);
  }

  function readAll() {
    // TODO: <Mark all notifications read via POST /api/v1/notifications/read-all>
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    toast.info("TODO: <Persist mark all notifications read>");
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          // TODO: <Refresh notifications feed on open>
          setOpen((o) => !o);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
        }
        className="relative grid h-9 w-9 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
      >
        <Bell size={18} aria-hidden />
        {unread > 0 ? (
          <span className="absolute right-1 top-1 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-semibold leading-4 text-white tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-40 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-surface shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-display text-[15px] font-semibold">
              Notifications
            </h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={readAll}
              disabled={unread === 0}
            >
              Mark all read
            </Button>
          </div>
          <ul className="max-h-104 overflow-y-auto">
            {loading ? (
              <li className="p-4">
                <Skeleton className="h-10" />
              </li>
            ) : items.length > 0 ? (
              items.map((n) => (
                <li key={n.id} className="border-b border-line last:border-0">
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        n.read ? "bg-transparent" : "bg-brand",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-sm",
                          n.read ? "text-ink-2" : "font-medium text-ink",
                        )}
                      >
                        {n.title}
                      </span>
                      {n.body ? (
                        <span className="mt-0.5 line-clamp-2 block text-[13px] text-ink-3">
                          {n.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-xs text-ink-3">
                        {timeAgo(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-8 text-center text-sm text-ink-3">
                You’re all caught up.
              </li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

// user menu
type Theme = "system" | "light" | "dark";
function applyTheme(t: Theme) {
  if (t === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
  try {
    localStorage.setItem("acadia-theme", t);
  } catch {
    /* storage unavailable: the choice just lasts for this page view */
  }
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "system";
  try {
    const t = localStorage.getItem("acadia-theme");
    if (t === "light" || t === "dark") return t;
  } catch {
    /* ignore */
  }
  return "system";
}

function UserMenu() {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) =>
      !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const cycle = () => {
    const next: Theme =
      theme === "system" ? "light" : theme === "light" ? "dark" : "system";
    setTheme(next);
    applyTheme(next);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-md p-1 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
      >
        <span
          aria-hidden
          className="grid h-8 w-8 place-items-center rounded-full bg-brand text-xs font-semibold text-brand-ink"
        >
          {initials}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-[13px] font-medium text-ink">
            {user.name}
          </span>
          <span className="block text-xs text-ink-3">
            {ROLE_LABEL[user.role]}
          </span>
        </span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-60 rounded-lg border border-line bg-surface p-1.5 shadow-xl"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-ink-3">{user.email}</p>
            <Badge tone="brand" className="mt-1.5">
              {ROLE_LABEL[user.role]}
            </Badge>
          </div>
          <hr className="my-1 border-line" />
          <Link
            role="menuitem"
            href={`${roleHome(user.role)}/profile`}
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-ink hover:bg-surface-2"
          >
            <UserRound size={16} aria-hidden /> Your profile
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={cycle}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
          >
            <History size={16} aria-hidden /> Theme:{" "}
            {theme === "system" ? "match device" : theme}
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

// shell
export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [drawer]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <div className="px-5 pt-5">
          <Wordmark />
        </div>
        <Sidebar role={user.role} />
        <p className="border-t border-line px-5 py-3 text-xs text-ink-3">
          {user.department?.name ?? "Bengal Institute of Technology"}
        </p>
      </aside>

      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setDrawer(false)}
          />
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-2xl">
            <div className="flex items-center justify-between px-5 pt-5">
              <Wordmark />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawer(false)}
                className="grid h-9 w-9 place-items-center rounded-md text-ink-2 hover:bg-surface-2"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            <Sidebar role={user.role} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      ) : null}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setDrawer(true)}
              className="grid h-9 w-9 place-items-center rounded-md text-ink-2 hover:bg-surface-2 lg:hidden"
            >
              <Menu size={20} aria-hidden />
            </button>
            <span className="lg:hidden">
              <Wordmark />
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main
          id="main"
          className="mx-auto w-full max-w-295 px-4 py-7 sm:px-6 lg:px-8 lg:py-9"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
