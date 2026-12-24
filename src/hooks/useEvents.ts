/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

// src/hooks/useEvents.ts
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import type { AuthEvent } from "@seamless-auth/types";

type EventsPage = { events: AuthEvent[]; total: number };

// An Express 4 adapter parses at most 20 repeats of one parameter into a list.
const TYPES_PER_REQUEST = 20;
// The API refuses a larger page with a 400.
const MAX_PAGE_SIZE = 100;

export function useEvents(params: {
  limit?: number;
  offset?: number;
  type?: string[];
  from?: string;
  to?: string;
}) {
  return useQuery({
    queryKey: [
      "events",
      params.limit,
      params.offset,
      params.type?.join(",") ?? "",
      params.from,
      params.to,
    ],
    queryFn: async () => {
      const fetchPage = (types: string[], limit?: number, offset?: number) => {
        const query = new URLSearchParams();

        if (limit !== undefined) query.set("limit", String(limit));
        if (offset !== undefined) query.set("offset", String(offset));
        types.forEach((type) => query.append("type", type));
        if (params.from) query.set("from", params.from);
        if (params.to) query.set("to", params.to);

        return apiFetch<EventsPage>(`/admin/auth-events?${query}`);
      };

      const requestedTypes = params.type?.filter(Boolean) ?? [];

      if (requestedTypes.length <= TYPES_PER_REQUEST) {
        return fetchPage(requestedTypes, params.limit, params.offset);
      }

      // Several lists merge into one page only if each is read from its start.
      const offset = params.offset ?? 0;
      const end = offset + (params.limit ?? 20);
      const requests: Promise<EventsPage>[] = [];
      const firstPages: Promise<EventsPage>[] = [];

      for (let i = 0; i < requestedTypes.length; i += TYPES_PER_REQUEST) {
        const types = requestedTypes.slice(i, i + TYPES_PER_REQUEST);

        for (let start = 0; start < end; start += MAX_PAGE_SIZE) {
          const request = fetchPage(
            types,
            Math.min(MAX_PAGE_SIZE, end - start),
            start,
          );
          requests.push(request);
          if (start === 0) firstPages.push(request);
        }
      }

      const events = (await Promise.all(requests))
        .flatMap((page) => page.events)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );

      return {
        events: events.slice(offset, end),
        total: (await Promise.all(firstPages)).reduce(
          (sum, page) => sum + page.total,
          0,
        ),
      };
    },
  });
}
