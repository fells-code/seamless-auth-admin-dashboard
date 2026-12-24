/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

// src/hooks/useUsers.ts
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { setSearchParam, setSortParams } from "../lib/listQuery";
import { setActivityParams, type UserFilters } from "../lib/userFilters";
import type { UsersListResponse } from "@seamless-auth/types";

export function useUsers(
  params: { search?: string; limit?: number; offset?: number } & UserFilters,
) {
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => {
      const query = new URLSearchParams();

      if (params.limit) query.set("limit", String(params.limit));
      if (params.offset) query.set("offset", String(params.offset));
      setSearchParam(query, params.search);
      if (params.role) query.set("role", params.role);
      if (params.verified !== undefined) {
        query.set("verified", String(params.verified));
      }
      // Resolved per request, so a refetch measures the window from now.
      setActivityParams(query, params.activity);
      setSortParams(query, params.sort);

      // `appliedFilters` is absent from an API that cannot filter this list,
      // which ignores the parameters and answers with every user.
      return apiFetch<UsersListResponse & { appliedFilters?: string[] }>(
        `/admin/users?${query}`,
      );
    },
    // Searching and paging change the query key. Without this the page would
    // fall back to its full-page loading state on every change, unmounting the
    // search box and losing focus mid-word.
    placeholderData: keepPreviousData,
  });
}
