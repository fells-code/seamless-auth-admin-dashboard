/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

// src/hooks/useSessions.ts
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import {
  DAY,
  hoursAgo,
  type ListSort,
  setSearchParam,
  setSortParams,
} from "../lib/listQuery";
import type { SessionListResponse } from "@seamless-auth/types";

export type SessionActivity = "recent" | "expiring" | "idle";
export type SessionSortKey = "ipAddress" | "lastUsedAt";

export function useSessions(
  params: {
    limit?: number;
    offset?: number;
    search?: string;
    activity?: SessionActivity;
    sort?: ListSort<SessionSortKey> | null;
  } = {},
) {
  return useQuery({
    // GET /admin/sessions applies a limit of 50 when none is sent, so calling
    // it bare returned a capped page that the screen then presented as the
    // whole deployment. The window is now explicit and part of the key.
    queryKey: ["sessions", params],
    queryFn: () => {
      const query = new URLSearchParams();

      if (params.limit !== undefined) query.set("limit", String(params.limit));
      if (params.offset) query.set("offset", String(params.offset));
      setSearchParam(query, params.search);
      // Resolved per request, so each poll measures the window from now.
      if (params.activity === "recent") query.set("usedSince", hoursAgo(1));
      if (params.activity === "idle") query.set("notUsedSince", hoursAgo(24));
      if (params.activity === "expiring") {
        query.set("expiresBefore", new Date(Date.now() + DAY).toISOString());
      }
      setSortParams(query, params.sort);

      const queryString = query.toString();

      // `appliedFilters` is absent from an API that cannot filter this list.
      return apiFetch<SessionListResponse & { appliedFilters?: string[] }>(
        `/admin/sessions${queryString ? `?${queryString}` : ""}`,
      );
    },
    // Paging changes the query key. Without this the screen would drop to its
    // full-page skeleton on every Next, losing the search box and the filter
    // selection mid-investigation.
    placeholderData: keepPreviousData,
    // The monitoring screens describe themselves as live, so revalidate on an
    // interval and when the operator returns to the tab. Manual refresh stays
    // available for anything more immediate.
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
