/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  X,
  LayoutDashboard,
  Users,
  Shield,
  Activity,
  KeyRound,
  Settings,
  Building2,
  Fingerprint,
  ClipboardCheck,
  ScrollText,
  AppWindow,
  Boxes,
  ListChecks,
  Braces,
  Webhook,
  Workflow,
  RadioTower,
} from "lucide-react";
import packageJson from "../../package.json";
import { trapTabKey } from "../lib/focusTrap";

type NavItem = {
  name: string;
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
};

type NavGroup = { group: string; items: NavItem[] };

const navItems: (NavItem | NavGroup)[] = [
  { name: "Overview", path: "/", icon: LayoutDashboard },
  { name: "Users", path: "/users", icon: Users },
  { name: "Organizations", path: "/organizations", icon: Building2 },
  { name: "Roles", path: "/roles", icon: ListChecks },
  { name: "Custom claims", path: "/custom-claims", icon: Braces },
  { name: "Applications", path: "/applications", icon: AppWindow },
  { name: "Resources", path: "/resources", icon: Boxes },
  {
    group: "Integrations",
    items: [
      { name: "Webhooks", path: "/webhooks", icon: Webhook },
      { name: "Login hooks", path: "/login-hooks", icon: Workflow },
      { name: "Audit streaming", path: "/audit-streaming", icon: RadioTower },
    ],
  },
  { name: "Enrollment", path: "/enrollment", icon: Fingerprint },
  { name: "Coverage", path: "/coverage", icon: ClipboardCheck },
  { name: "Sessions", path: "/sessions", icon: KeyRound },
  { name: "Events", path: "/events", icon: Activity },
  { name: "Security", path: "/security", icon: Shield },
  { name: "Policy", path: "/policy", icon: ScrollText },
  { name: "System", path: "/system", icon: Settings },
];

type SidebarProps = {
  mobileOpen?: boolean;
  onClose?: () => void;
};

type SidebarContentProps = {
  onNavigate?: () => void;
  showBranding?: boolean;
};

function NavItemLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      onClick={onNavigate}
      className={({ isActive }) =>
        [
          "group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition",
          isActive
            ? "bg-[var(--primary)]/10 text-primary border border-[var(--primary)]/20"
            : "text-muted hover:bg-surface-alt hover:text-primary",
        ].join(" ")
      }
    >
      <Icon size={18} className="transition-colors group-hover:text-primary" />
      <span className="font-medium tracking-tight">{item.name}</span>
      <span
        className={`ml-auto h-1.5 w-1.5 rounded-full transition ${
          active ? "bg-primary" : "bg-transparent"
        }`}
      />
    </NavLink>
  );
}

function SidebarContent({
  onNavigate,
  showBranding = true,
}: SidebarContentProps) {
  const location = useLocation();

  return (
    <>
      {showBranding && (
        <div className="mb-8 px-2">
          <div className="text-lg font-semibold tracking-tight">
            Seamless Auth
          </div>
          <div className="mt-1 text-xs text-muted">Control plane</div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex flex-col gap-1">
        {navItems.map((entry) =>
          "group" in entry ? (
            <div
              key={entry.group}
              role="group"
              aria-label={entry.group}
              className="mt-3 flex flex-col gap-1"
            >
              <div className="px-3 pb-1 text-[11px] uppercase tracking-[0.18em] text-muted">
                {entry.group}
              </div>
              {entry.items.map((item) => (
                <NavItemLink
                  key={item.path}
                  item={item}
                  active={location.pathname === item.path}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          ) : (
            <NavItemLink
              key={entry.path}
              item={entry}
              active={location.pathname === entry.path}
              onNavigate={onNavigate}
            />
          ),
        )}
      </nav>

      {/* Footer spacer */}
      <div className="flex-1" />

      {/* Optional footer (future space for version / env) */}
      <div className="text-xs text-muted px-2 pt-4 border-t border-subtle">
        v{packageJson.version}
      </div>
    </>
  );
}

export default function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;

    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose?.();
        return;
      }

      // The drawer advertises aria-modal, but Tab walked straight out into the
      // page behind it, which was still reachable. Dialog already did this.
      const drawer = drawerRef.current;
      if (drawer) {
        trapTabKey(event, drawer);
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, [mobileOpen, onClose]);

  return (
    <>
      <aside className="hidden h-full w-64 flex-col border-r border-subtle bg-surface px-4 py-5 lg:flex">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Presentational backdrop. A full-viewport button was a screen-sized
              tab stop; Escape and the close control are the keyboard paths out. */}
          <div
            className="absolute inset-0 bg-black/45"
            onClick={onClose}
            aria-hidden="true"
          />

          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            tabIndex={-1}
            className="relative z-10 flex h-full w-[min(20rem,85vw)] flex-col border-r border-subtle bg-surface px-4 py-5 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between px-2">
              <div>
                <div className="text-lg font-semibold tracking-tight">
                  Seamless Auth
                </div>
                <div className="mt-1 text-xs text-muted">Control plane</div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-subtle bg-surface-alt p-2 text-muted transition hover:text-primary"
                aria-label="Close navigation menu"
              >
                <X size={18} />
              </button>
            </div>

            <SidebarContent onNavigate={onClose} showBranding={false} />
          </aside>
        </div>
      )}
    </>
  );
}
