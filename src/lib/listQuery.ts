/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

/** The sort a list endpoint applies across every row, not only the loaded page. */
export type ListSort<K extends string = string> = {
  key: K;
  order: "asc" | "desc";
};

/** The API refuses a search longer than this with a 400. */
export const SEARCH_MAX_LENGTH = 120;

const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

export function hoursAgo(hours: number, now = Date.now()) {
  return new Date(now - hours * HOUR).toISOString();
}

/** Sets a trimmed search term, or nothing: the API refuses a blank one. */
export function setSearchParam(query: URLSearchParams, search?: string) {
  const term = search?.trim().slice(0, SEARCH_MAX_LENGTH);
  if (term) query.set("search", term);
}

export function setSortParams(query: URLSearchParams, sort?: ListSort | null) {
  if (!sort) return;
  query.set("sort", sort.key);
  query.set("order", sort.order);
}
