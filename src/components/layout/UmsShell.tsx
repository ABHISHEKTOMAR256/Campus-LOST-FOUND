"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FilePlus2,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  PackagePlus,
  Search,
  Settings,
  Shield,
  Sparkles,
  User as UserIcon,
  Users,
  BarChart3,
  CheckCheck,
  X,
  History,
  Inbox,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Report Lost", href: "/report-lost", icon: <FilePlus2 className="h-4 w-4" /> },
  { label: "Report Found", href: "/report-found", icon: <PackagePlus className="h-4 w-4" /> },
  { label: "Found Items", href: "/found-items", icon: <Search className="h-4 w-4" /> },
  { label: "Complaints", href: "/my-complaints", icon: <ClipboardList className="h-4 w-4" /> },
  { label: "AI Matches", href: "/ai-matches", icon: <Sparkles className="h-4 w-4" /> },
  { label: "My Claims", href: "/my-claims", icon: <PackageCheck className="h-4 w-4" /> },
  { label: "Notifications", href: "/notifications", icon: <Bell className="h-4 w-4" /> },
  { label: "Profile", href: "/profile", icon: <UserIcon className="h-4 w-4" /> },
  { label: "Help", href: "/help", icon: <HelpCircle className="h-4 w-4" /> },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "AI Matches", href: "/admin/ai-matches", icon: <Sparkles className="h-4 w-4" /> },
  { label: "Claims", href: "/admin/claims", icon: <PackageCheck className="h-4 w-4" /> },
  { label: "Lost Reports", href: "/admin/lost-reports", icon: <ClipboardList className="h-4 w-4" /> },
  { label: "Found Items", href: "/admin/found-items", icon: <Compass className="h-4 w-4" /> },
  { label: "Collection Points", href: "/admin/collection-points", icon: <MapPin className="h-4 w-4" /> },
  { label: "Users", href: "/admin/users", icon: <Users className="h-4 w-4" /> },
  { label: "Analytics", href: "/admin/analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { label: "Settings", href: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
  { label: "Security Desk", href: "/security/dashboard", icon: <Shield className="h-4 w-4" /> },
];

const SECURITY_NAV: NavItem[] = [
  { label: "Overview", href: "/security/dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Receive Item", href: "/security/receive-item", icon: <Inbox className="h-4 w-4" /> },
  { label: "Verify OTP", href: "/security/verify-collection", icon: <PackageCheck className="h-4 w-4" /> },
  { label: "Handovers", href: "/security/handover-history", icon: <History className="h-4 w-4" /> },
  { label: "Found Items", href: "/found-items", icon: <Search className="h-4 w-4" /> },
];

export function UmsShell({
  title,
  breadcrumbs = [],
  allowedRoles,
  children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; href?: string }>;
  allowedRoles?: Array<"student" | "admin" | "security">;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    profile,
    loading,
    notifications,
    unreadCount,
    logout,
    getToken,
  } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems =
    profile?.role === "admin"
      ? ADMIN_NAV
      : profile?.role === "security"
      ? SECURITY_NAV
      : STUDENT_NAV;

  const handleMarkAllRead = async () => {
    try {
      const token = await getToken();
      await apiRequest("/api/notifications", token, {
        method: "PATCH",
        body: JSON.stringify({ action: "MARK_ALL_READ" }),
      });
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F6F8]">
        <div className="h-1 bg-[#F58220]" />
        <div className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-7 w-24 bg-slate-200 rounded animate-pulse" />
        </div>
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-4">
          <div className="h-24 bg-white rounded-lg border border-slate-200 animate-pulse" />
          <div className="h-64 bg-white rounded-lg border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8] p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-sm w-full text-center space-y-4">
          <img src="/lpu-crest.svg" alt="LPU" className="h-12 w-12 mx-auto" />
          <h1 className="text-lg font-bold text-[#212121]">Sign In Required</h1>
          <p className="text-xs text-slate-500">
            Please sign in to continue.
          </p>
          <div className="flex gap-2.5 justify-center pt-1">
            <Link
              href="/login"
              className="px-5 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="px-5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-[#212121]"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    const homeForRole =
      profile.role === "admin"
        ? "/admin/dashboard"
        : profile.role === "security"
        ? "/security/dashboard"
        : "/dashboard";
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8] p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-sm w-full text-center space-y-4">
          <Shield className="h-9 w-9 text-red-600 mx-auto" />
          <h1 className="text-base font-bold text-[#212121]">Access Restricted</h1>
          <Link
            href={homeForRole}
            className="inline-block px-5 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8]">
      {/* Clean Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="h-[3px] bg-[#F58220] w-full" />
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Link
              href={
                profile.role === "admin"
                  ? "/admin/dashboard"
                  : profile.role === "security"
                  ? "/security/dashboard"
                  : "/dashboard"
              }
              className="flex items-center gap-2.5 min-w-0"
            >
              <img src="/lpu-crest.svg" alt="LPU" className="h-8 w-8 rounded shrink-0" />
              <span className="font-bold text-sm sm:text-base text-[#212121] truncate">
                LPU Lost &amp; Found
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-[#F58220] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-40 overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#F5F6F8] border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#212121]">
                      Notifications ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-[#F58220] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">
                        No notifications.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <Link
                          key={n.id}
                          href={n.actionUrl || "/notifications"}
                          onClick={() => setNotifOpen(false)}
                          className={`block p-3 hover:bg-slate-50 ${
                            n.read ? "bg-white" : "bg-orange-50/30"
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#212121]">
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="block text-center py-2 text-xs font-medium text-[#F58220] bg-[#F5F6F8] border-t border-slate-200"
                  >
                    View All
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/profile"
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:border-[#F58220]"
            >
              <div className="h-6 w-6 rounded-full bg-[#F58220] text-white text-[11px] font-bold flex items-center justify-center uppercase">
                {profile.name.slice(0, 2)}
              </div>
              <span className="text-xs font-medium text-[#212121] max-w-[120px] truncate">
                {profile.name.split(" ")[0]}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 sm:px-3 sm:py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 inline-flex items-center gap-1.5 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Clean Sidebar */}
        <aside
          className={`hidden lg:flex flex-col bg-white border-r border-slate-200 transition-all duration-200 ${
            collapsed ? "w-15" : "w-56"
          }`}
        >
          <div className="p-2.5 border-b border-slate-100 flex items-center justify-between">
            {!collapsed && (
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2">
                {profile.role}
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-500 ml-auto cursor-pointer"
              aria-label="Toggle sidebar"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 p-2 space-y-0.5">
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" &&
                  item.href !== "/admin/dashboard" &&
                  item.href !== "/security/dashboard" &&
                  pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#F58220] text-white"
                      : "text-[#212121] hover:bg-slate-100"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative bg-white w-64 h-full flex flex-col shadow-xl z-10">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-[#F58220] text-white">
                <span className="font-bold text-sm">LPU Lost &amp; Found</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium ${
                      pathname === item.href
                        ? "bg-[#F58220] text-white"
                        : "text-[#212121] hover:bg-slate-100"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>
            </div>
          </div>
        )}

        {/* Workspace */}
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              {breadcrumbs.length > 0 && (
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-0.5"
                >
                  <Link href="/" className="hover:text-[#F58220]">
                    Home
                  </Link>
                  {breadcrumbs.map((bc, idx) => (
                    <React.Fragment key={idx}>
                      <span>/</span>
                      {bc.href ? (
                        <Link href={bc.href} className="hover:text-[#F58220]">
                          {bc.label}
                        </Link>
                      ) : (
                        <span className="text-slate-600">{bc.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              )}
              <h1 className="text-base sm:text-lg font-bold text-[#212121]">
                {title}
              </h1>
            </div>
          </div>

          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto"
          >
            {children}
          </motion.div>

          <footer className="bg-white border-t border-slate-200 px-6 py-2.5 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>Academic Project Prototype — Not an Official LPU Service</span>
            <span>INT335 • Lost on a 600-Acre Campus</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
