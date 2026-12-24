/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { hoursAgo, type ListSort } from "./listQuery";

export const USER_ACTIVITY_OPTIONS = [
  { value: "active_session", label: "Signed in now" },
  { value: "last_24h", label: "Sign-in in last 24 hours" },
  { value: "last_7d", label: "Sign-in in last 7 days" },
  { value: "last_30d", label: "Sign-in in last 30 days" },
  { value: "inactive_30d", label: "No sign-in in 30 days" },
  { value: "never", label: "Never signed in" },
] as const;

export type UserActivity = (typeof USER_ACTIVITY_OPTIONS)[number]["value"];

export const USER_SORT_KEYS = ["email", "verified", "lastLogin"] as const;
export type UserSortKey = (typeof USER_SORT_KEYS)[number];

export type UserFilters = {
  role?: string;
  verified?: boolean;
  activity?: UserActivity;
  sort?: ListSort<UserSortKey> | null;
};

/** Reads the filters a Users URL carries, dropping values this version does not know. */
export function parseUserFilters(params: URLSearchParams): UserFilters {
  const verified = params.get("verified");
  const activity = USER_ACTIVITY_OPTIONS.find(
    (option) => option.value === params.get("activity"),
  )?.value;
  const sortKey = USER_SORT_KEYS.find((key) => key === params.get("sort"));

  return {
    role: params.get("role") || undefined,
    verified:
      verified === "true" ? true : verified === "false" ? false : undefined,
    activity,
    sort: sortKey
      ? {
          key: sortKey,
          order: params.get("order") === "desc" ? "desc" : "asc",
        }
      : null,
  };
}

/** Sets the API parameters for an activity choice, measured from now. */
export function setActivityParams(
  query: URLSearchParams,
  activity?: UserActivity,
  now?: number,
) {
  switch (activity) {
    case "active_session":
      query.set("activeSession", "true");
      break;
    case "last_24h":
      query.set("signedInSince", hoursAgo(24, now));
      break;
    case "last_7d":
      query.set("signedInSince", hoursAgo(24 * 7, now));
      break;
    case "last_30d":
      query.set("signedInSince", hoursAgo(24 * 30, now));
      break;
    case "inactive_30d":
      query.set("notSignedInSince", hoursAgo(24 * 30, now));
      break;
    case "never":
      query.set("neverSignedIn", "true");
      break;
  }
}
