/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import type { ComponentType } from "react";
import { useState } from "react";
import clsx from "clsx";
import { Clock3, ShieldAlert, Trash2, Wifi } from "lucide-react";
import {
  type SessionActivity,
  type SessionSortKey,
  useSessions,
} from "../hooks/useSessions";
import { usePagination } from "../hooks/usePagination";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import type { ListSort } from "../lib/listQuery";
import { useRevokeSession } from "../hooks/useRevokeSession";
import Table from "../components/Table";
import Skeleton from "../components/Skeleton";
import StatCard from "../components/StatCard";
import SearchInput from "../components/SearchInput";
import { Section } from "../components/Section";
import {
  QueryErrorState,
  ReadOnlyNotice,
  StateMessage,
} from "../components/StateMessage";
import { getErrorMessage } from "../lib/errorMessage";
import { useAdminPermissions } from "../hooks/useAdminPermissions";
import { useStepUpGuard } from "../hooks/useStepUpGuard";
import { Download } from "lucide-react";
import RefreshControl from "../components/RefreshControl";
import { exportCsv } from "../lib/csvExport";
import { useToast } from "../hooks/useToast";
import { useConfirm } from "../hooks/useConfirm";
import type { Session } from "@seamless-auth/types";

type ActivityFilter = "all" | SessionActivity;

const FILTER_OPTIONS: { value: ActivityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "recent", label: "Used in the last hour" },
  { value: "expiring", label: "Expiring in 24 hours" },
  { value: "idle", label: "Idle for 24 hours" },
];

function formatUserAgent(ua?: string | null) {
  if (!ua) return "Unknown device";

  // Order matters: Edge and most Chromium-based user agents also contain
  // "Chrome", and Chrome contains "Safari", so the specific tokens have to be
  // tested before the generic ones.
  if (ua.includes("Firefox")) return "Firefox";
  if (ua.includes("Edg")) return "Edge";
  if (ua.includes("OPR") || ua.includes("Opera")) return "Opera";
  if (ua.includes("Chrome") || ua.includes("Chromium")) return "Chrome";
  if (ua.includes("Safari")) return "Safari";

  return "Other client";
}

function formatDeviceSummary(ua?: string | null) {
  if (!ua) return "No user agent available";

  if (ua.includes("Mac OS X")) return "macOS device";
  if (ua.includes("Windows")) return "Windows device";
  if (ua.includes("Linux")) return "Linux device";
  if (ua.includes("iPhone")) return "iPhone";
  if (ua.includes("Android")) return "Android device";

  return ua;
}

function formatTimeAgo(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diff / 60000);

  if (mins < 60) return `${mins}m ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;

  return `${Math.floor(hours / 24)}d ago`;
}

function formatTimeUntil(value: string) {
  const diff = new Date(value).getTime() - Date.now();

  if (diff <= 0) return "expired";

  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `in ${mins}m`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `in ${hours}h`;

  return `in ${Math.floor(hours / 24)}d`;
}

function isRecent(session: Session) {
  return Date.now() - new Date(session.lastUsedAt).getTime() <= 60 * 60 * 1000;
}

function isIdle(session: Session) {
  return (
    Date.now() - new Date(session.lastUsedAt).getTime() >= 24 * 60 * 60 * 1000
  );
}

function isExpired(session: Session) {
  return new Date(session.expiresAt).getTime() <= Date.now();
}

function isExpiringSoon(session: Session) {
  const diff = new Date(session.expiresAt).getTime() - Date.now();

  return diff >= 0 && diff <= 24 * 60 * 60 * 1000;
}

export default function Sessions() {
  const { limit, offset, setLimit, setOffset } = usePagination("sessions", 50);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const [sort, setSort] = useState<ListSort<SessionSortKey> | null>(null);
  const debouncedSearch = useDebouncedValue(search);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    isPlaceholderData,
    dataUpdatedAt,
  } = useSessions({
    limit,
    offset,
    search: debouncedSearch,
    activity: filter === "all" ? undefined : filter,
    sort,
  });
  const revoke = useRevokeSession();
  const { canWrite } = useAdminPermissions();
  const ensureStepUp = useStepUpGuard();
  const toast = useToast();
  const confirm = useConfirm();

  const sessions = data?.sessions ?? [];
  const total = data?.total ?? 0;

  // The feed can include sessions whose expiry has already passed, and the
  // table already formats those as expired, but every returned row counted as
  // active, inflating the figure with sessions that can no longer be used.
  const expiredCount = sessions.filter(isExpired).length;
  const activeCount = sessions.length - expiredCount;

  // An API that cannot filter this list says nothing about filters.
  const canFilter = data?.appliedFilters !== undefined;
  const isNarrowed = search.trim() !== "" || filter !== "all";

  const uniqueIps = new Set(
    sessions.map((session) => session.ipAddress).filter(Boolean),
  ).size;
  const recentCount = sessions.filter(isRecent).length;
  const expiringSoonCount = sessions.filter(isExpiringSoon).length;
  const idleCount = sessions.filter(isIdle).length;

  const exportSessions = () =>
    exportCsv(
      `sessions-${new Date().toISOString().slice(0, 10)}-rows-${offset + 1}-${offset + sessions.length}.csv`,
      sessions,
      [
        { header: "Session ID", value: (row) => row.id },
        { header: "Device", value: (row) => row.deviceName },
        { header: "IP address", value: (row) => row.ipAddress },
        { header: "User agent", value: (row) => row.userAgent },
        { header: "Browser", value: (row) => formatUserAgent(row.userAgent) },
        { header: "Last used", value: (row) => row.lastUsedAt },
        { header: "Expires", value: (row) => row.expiresAt },
        { header: "Expired", value: (row) => (isExpired(row) ? "yes" : "no") },
      ],
    );

  const revokeSession = async (session: Session) => {
    if (
      !(await confirm({
        title: "Revoke session",
        description: "This session will be signed out immediately.",
        confirmLabel: "Revoke",
        tone: "danger",
      }))
    ) {
      return;
    }

    if (!(await ensureStepUp())) {
      return;
    }

    revoke.mutate(session.id, {
      onSuccess: () => {
        toast.success("Session revoked", "The selected session was revoked.");

        // Removing the only row on a page past the first leaves the offset
        // beyond the end of the result set, so the next fetch returns nothing
        // and the screen looks broken until Prev is pressed.
        if (sessions.length === 1 && offset > 0) {
          setOffset(Math.max(0, offset - limit));
        }
      },
      onError: (error) => {
        toast.error("Session revoke failed", getErrorMessage(error));
      },
    });
  };

  const revokeSelectedSessions = async (selectedSessions: Session[]) => {
    if (
      !(await confirm({
        title: "Revoke sessions",
        description: `Revoke ${selectedSessions.length} selected sessions? They will be signed out immediately.`,
        confirmLabel: "Revoke",
        tone: "danger",
      }))
    ) {
      return;
    }

    if (!(await ensureStepUp())) {
      return;
    }

    try {
      await Promise.all(
        selectedSessions.map((session) => revoke.mutateAsync(session.id)),
      );
      toast.success(
        "Sessions revoked",
        `${selectedSessions.length} sessions were revoked.`,
      );

      if (selectedSessions.length >= sessions.length && offset > 0) {
        setOffset(Math.max(0, offset - limit));
      }
    } catch (error) {
      toast.error("Session revoke failed", getErrorMessage(error));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-[28px]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-[440px] rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <QueryErrorState
        title="Could not load sessions"
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[28px] border border-subtle bg-surface shadow-[0_1px_0_rgba(255,255,255,0.35)_inset]">
        <div className="relative px-6 py-6 lg:px-8 lg:py-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute left-0 top-0 h-40 w-40 rounded-full bg-[color:var(--accent-soft)] blur-3xl opacity-70" />
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-[color:var(--highlight)]/10 blur-3xl" />
          </div>

          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted">
                  Session Hygiene
                </div>
                <h1 className="heading-1">Sessions</h1>
                <p className="max-w-2xl text-sm text-muted">
                  Review active sessions, spot stale access, and revoke tokens
                  that no longer look healthy. This view currently emphasizes
                  IP, device signature, and expiry timing. The search and
                  filters cover every live session.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {canFilter &&
                  FILTER_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={filter === option.value}
                      onClick={() => {
                        setFilter(option.value);
                        setOffset(0);
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs transition ${
                        filter === option.value
                          ? "border-[var(--primary)] bg-[var(--surface-alt)] text-primary"
                          : "border-subtle bg-surface text-muted hover:bg-[var(--surface-alt)] hover:text-primary"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              <FocusPanel
                icon={Clock3}
                title="Recent activity"
                value={`${recentCount}`}
                description="Sessions on this page seen in the last hour and likely tied to current operator activity."
              />

              <FocusPanel
                icon={ShieldAlert}
                title="Needs attention"
                value={`${expiringSoonCount + idleCount}`}
                description="Sessions on this page that are expiring soon or have gone quiet long enough to review."
              />

              <FocusPanel
                icon={Wifi}
                title="Network spread"
                value={`${uniqueIps}`}
                description="Distinct IP addresses across the sessions on this page."
              />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label={isNarrowed ? "Matching Sessions" : "Total Sessions"}
          value={total}
          hint={
            isNarrowed
              ? "Live sessions matching the search and filter"
              : "Every session the admin sessions feed reports"
          }
        />
        <StatCard
          label="Active On Page"
          value={activeCount}
          hint={
            expiredCount > 0
              ? `Of ${sessions.length} on this page, ${expiredCount} expired ${expiredCount === 1 ? "session" : "sessions"} excluded`
              : `Of ${sessions.length} on this page`
          }
        />
        <StatCard
          label="Distinct IPs On Page"
          value={uniqueIps}
          hint="Useful for spotting spread and unusual access patterns"
        />
        <StatCard
          label="Expiring Soon On Page"
          value={expiringSoonCount}
          hint="Sessions on this page ending in the next 24 hours"
        />
        <StatCard
          label="Idle On Page"
          value={idleCount}
          hint="Sessions on this page not used in at least the last 24 hours"
        />
      </div>

      <Section
        title="Session Inventory"
        description="Search by IP address or device, and filter by activity, across every live session."
        actions={
          <div className="flex w-full flex-wrap items-center justify-end gap-3">
            <RefreshControl
              onRefresh={() => void refetch()}
              isRefreshing={isFetching}
              updatedAt={dataUpdatedAt}
            />

            <button
              type="button"
              onClick={exportSessions}
              disabled={sessions.length === 0}
              title="Exports the sessions loaded on this page, not the whole feed"
              className="btn btn-secondary disabled:opacity-50"
            >
              <Download size={14} aria-hidden="true" />
              Export Page
            </button>

            {canFilter && (
              <div className="w-full max-w-sm">
                <SearchInput
                  value={search}
                  onChange={(value) => {
                    setSearch(value);
                    setOffset(0);
                  }}
                  placeholder="Search by IP or device"
                />
              </div>
            )}
          </div>
        }
      >
        {!canWrite && <ReadOnlyNotice />}
        {revoke.isError && (
          <StateMessage
            tone="error"
            title="Session revoke failed"
            description={getErrorMessage(revoke.error)}
          />
        )}
        {!canFilter && (
          <StateMessage
            tone="info"
            title="Search and filters need a newer API"
            description="This Seamless Auth API does not filter or sort this list. Upgrade it to use these controls. Until then, sorting covers the loaded page only."
          />
        )}
        {/* Dimmed while the rows still belong to the previous filter. The
            minute poll keeps its rows, so it does not flicker. */}
        <div
          aria-busy={isPlaceholderData}
          className={clsx(
            "transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
        >
          <Table<Session>
            label="Active sessions"
            rowLabel={(session) =>
              session.ipAddress
                ? `session from ${session.ipAddress}`
                : "session"
            }
            selectable={canWrite}
            limit={limit}
            offset={offset}
            total={total}
            onPageChange={setOffset}
            onPageSizeChange={setLimit}
            sort={sort}
            onSortChange={
              canFilter
                ? ({ key, order }) => {
                    setSort({ key: key as SessionSortKey, order });
                    setOffset(0);
                  }
                : undefined
            }
            emptyTitle={
              isNarrowed
                ? "No sessions match these filters"
                : "No live sessions"
            }
            emptyDescription={
              isNarrowed
                ? "Try clearing the search or switching to a different session state."
                : "Sessions appear here once users sign in."
            }
            columns={[
              {
                key: "ipAddress",
                label: "Network",
                sortable: true,
                width: "medium",
                wrap: true,
                render: (value, row) => (
                  <div className="flex flex-col">
                    <span className="font-mono text-sm text-primary">
                      {value ?? "Unknown IP"}
                    </span>
                    <span className="text-xs text-muted">
                      Expires {formatTimeUntil(row.expiresAt)}
                    </span>
                  </div>
                ),
              },
              {
                key: "userAgent",
                label: "Device",
                width: "wide",
                wrap: true,
                render: (value) => (
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-primary">
                      {formatUserAgent(value)}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {formatDeviceSummary(value)}
                    </span>
                  </div>
                ),
              },
              {
                key: "lastUsedAt",
                label: "Last Seen",
                sortable: true,
                width: "medium",
                wrap: true,
                render: (value, row) => (
                  <div className="flex flex-col">
                    <span className="text-sm text-primary">
                      {formatTimeAgo(value as string)}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(row.lastUsedAt).toLocaleString()}
                    </span>
                  </div>
                ),
              },
            ]}
            data={sessions}
            actions={
              canWrite
                ? [
                    {
                      icon: Trash2,
                      label: "Revoke",
                      variant: "danger" as const,
                      onClick: (row: Session) => void revokeSession(row),
                    },
                  ]
                : []
            }
            bulkActions={
              canWrite
                ? [
                    {
                      label: "Revoke Selected",
                      variant: "danger" as const,
                      onClick: (rows: Session[]) =>
                        void revokeSelectedSessions(rows),
                    },
                  ]
                : []
            }
          />
        </div>
      </Section>
    </div>
  );
}

function FocusPanel({
  icon: Icon,
  title,
  value,
  description,
}: {
  icon: ComponentType<{ size?: number }>;
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-subtle bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface-alt)_72%,transparent),transparent)] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="rounded-xl bg-surface p-2 text-[var(--primary)] shadow-sm">
          <Icon size={18} />
        </div>

        <div className="text-2xl font-semibold tracking-tight text-primary">
          {value}
        </div>
      </div>

      <div className="mt-4 space-y-1">
        <div className="text-sm font-medium text-primary">{title}</div>
        <div className="text-sm text-muted">{description}</div>
      </div>
    </div>
  );
}
