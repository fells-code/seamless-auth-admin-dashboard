/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { useState } from "react";

// GET list endpoints refuse a limit above 100.
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function storageKey(table: string) {
  return `seamless-admin-page-size:${table}`;
}

function readPageSize(table: string, fallback: number) {
  try {
    const stored = Number(localStorage.getItem(storageKey(table)));
    return PAGE_SIZE_OPTIONS.includes(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

/** Paging state for one table. The page size is remembered per table. */
export function usePagination(table: string, defaultLimit: number) {
  const [limit, setLimitState] = useState(() =>
    readPageSize(table, defaultLimit),
  );
  const [offset, setOffset] = useState(0);

  const setLimit = (next: number) => {
    setLimitState(next);
    // Lands on the page that still holds the first row on screen.
    setOffset((current) => Math.floor(current / next) * next);

    try {
      localStorage.setItem(storageKey(table), String(next));
    } catch {
      // Storage can be blocked. The size still applies to this visit.
    }
  };

  return { limit, offset, setLimit, setOffset };
}
