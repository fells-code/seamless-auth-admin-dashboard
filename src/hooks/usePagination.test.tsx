/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePagination } from "./usePagination";

describe("usePagination", () => {
  beforeEach(() => localStorage.clear());

  it("remembers the page size per table", () => {
    const { result } = renderHook(() => usePagination("users", 25));
    act(() => result.current.setLimit(100));

    expect(
      renderHook(() => usePagination("users", 25)).result.current.limit,
    ).toBe(100);
    expect(
      renderHook(() => usePagination("events", 25)).result.current.limit,
    ).toBe(25);
  });

  it("keeps the first visible row on screen when the size changes", () => {
    const { result } = renderHook(() => usePagination("users", 25));
    act(() => result.current.setOffset(75));
    act(() => result.current.setLimit(50));

    expect(result.current.offset).toBe(50);
  });

  it("ignores a stored size the API would refuse", () => {
    localStorage.setItem("seamless-admin-page-size:users", "5000");

    expect(
      renderHook(() => usePagination("users", 25)).result.current.limit,
    ).toBe(25);
  });
});
