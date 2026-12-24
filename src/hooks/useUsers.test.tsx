/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUsers } from "./useUsers";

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

describe("useUsers", () => {
  beforeEach(() => {
    apiFetch.mockReset();
    apiFetch.mockResolvedValue({ users: [], total: 0 });
  });

  it("builds the query string from paging and search params", async () => {
    const { result } = renderHook(
      () => useUsers({ limit: 25, offset: 50, search: "ada" }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith(
      "/admin/users?limit=25&offset=50&search=ada",
    );
  });

  it("sends column filters and the sort", async () => {
    const { result } = renderHook(
      () =>
        useUsers({
          role: "admin",
          verified: false,
          activity: "active_session",
          sort: { key: "lastLogin", order: "desc" },
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith(
      "/admin/users?role=admin&verified=false&activeSession=true&sort=lastLogin&order=desc",
    );
  });

  it("does not send a blank search, which the API refuses", async () => {
    const { result } = renderHook(() => useUsers({ search: "   " }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith("/admin/users?");
  });

  it("omits zero and empty values so defaults are left to the API", async () => {
    const { result } = renderHook(
      () => useUsers({ limit: 25, offset: 0, search: "" }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith("/admin/users?limit=25");
  });

  it("requests without params when none are supplied", async () => {
    const { result } = renderHook(() => useUsers({}), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith("/admin/users?");
  });

  it("encodes search terms with special characters", async () => {
    const { result } = renderHook(() => useUsers({ search: "a d@e.com" }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiFetch).toHaveBeenCalledWith("/admin/users?search=a+d%40e.com");
  });

  it("keeps the previous results on screen while a new search loads", async () => {
    let resolveSecond: ((value: unknown) => void) | undefined;

    apiFetch
      .mockResolvedValueOnce({ users: [{ id: "user_1" }], total: 1 })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { result, rerender } = renderHook(
      ({ search }) => useUsers({ limit: 25, search }),
      { wrapper: createWrapper(), initialProps: { search: "a" } },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      users: [{ id: "user_1" }],
      total: 1,
    });

    // A new search key would otherwise drop back to the loading state, which
    // makes the page unmount its shell and lose the focused search box.
    rerender({ search: "ab" });

    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual({
      users: [{ id: "user_1" }],
      total: 1,
    });

    resolveSecond?.({ users: [{ id: "user_2" }], total: 1 });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        users: [{ id: "user_2" }],
        total: 1,
      }),
    );
  });
});
