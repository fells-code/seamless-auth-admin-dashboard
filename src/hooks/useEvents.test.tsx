/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEvents } from "./useEvents";

const apiFetch = vi.hoisted(() => vi.fn());

vi.mock("../lib/api", () => ({
  apiFetch,
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function requestedPaths() {
  return apiFetch.mock.calls.map((call) => String(call[0]));
}

describe("useEvents", () => {
  beforeEach(() => {
    apiFetch.mockReset();
  });

  it("issues a single request when no type filter is applied", async () => {
    apiFetch.mockResolvedValue({ events: [], total: 0 });

    const { result } = renderHook(() => useEvents({ limit: 20, offset: 0 }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(requestedPaths()[0]).toBe("/admin/auth-events?limit=20&offset=0");
  });

  it("passes a single type and the date range through as query params", async () => {
    apiFetch.mockResolvedValue({ events: [], total: 0 });

    const { result } = renderHook(
      () =>
        useEvents({
          limit: 10,
          offset: 0,
          type: ["login_success"],
          from: "2026-01-01",
          to: "2026-01-31",
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(requestedPaths()[0]).toBe(
      "/admin/auth-events?limit=10&offset=0&type=login_success&from=2026-01-01&to=2026-01-31",
    );
  });

  it("asks for several types in one request, so the server pages them", async () => {
    apiFetch.mockResolvedValue({ events: [], total: 0 });

    const { result } = renderHook(
      () => useEvents({ limit: 100, offset: 200, type: ["alpha", "beta"] }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(requestedPaths()).toEqual([
      "/admin/auth-events?limit=100&offset=200&type=alpha&type=beta",
    ]);
  });

  it("merges batches when there are too many types for one request", async () => {
    const types = Array.from({ length: 25 }, (_, i) => `type_${i}`);
    const at = (minute: number) =>
      new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();

    // The first batch holds the even minutes and the second the odd ones.
    apiFetch.mockImplementation((path: string) => {
      const query = new URLSearchParams(path.split("?")[1]);
      const parity = query.getAll("type").includes("type_0") ? 0 : 1;
      const rows = Array.from({ length: 150 }, (_, i) => {
        const minute = (149 - i) * 2 + parity;
        return { id: String(minute), created_at: at(minute) };
      });
      const offset = Number(query.get("offset"));
      const limit = Number(query.get("limit"));

      return Promise.resolve({
        events: rows.slice(offset, offset + limit),
        total: rows.length,
      });
    });

    const { result } = renderHook(
      () => useEvents({ limit: 50, offset: 100, type: types }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const limits = requestedPaths().map((path) =>
      Number(new URLSearchParams(path.split("?")[1]).get("limit")),
    );
    expect(limits).toEqual([100, 50, 100, 50]);
    expect(result.current.data?.total).toBe(300);
    expect(result.current.data?.events.map((event) => event.id)).toEqual(
      Array.from({ length: 50 }, (_, i) => String(199 - i)),
    );
  });

  it("ignores empty type entries when deciding how many requests to make", async () => {
    apiFetch.mockResolvedValue({ events: [], total: 0 });

    const { result } = renderHook(
      () => useEvents({ limit: 5, offset: 0, type: ["", "login_success"] }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(requestedPaths()[0]).toBe(
      "/admin/auth-events?limit=5&offset=0&type=login_success",
    );
  });
});
