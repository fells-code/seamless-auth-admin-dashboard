/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { useQuery } from "@tanstack/react-query";
import { ApiError, apiFetch } from "../lib/api";

// Mirrors LifetimeMetricsResponseSchema in seamless-auth-api. It is not in
// @seamless-auth/types yet.
export interface LifetimeMetricsResponse {
  /** The earliest row any total covers. Null before anything is counted. */
  countedSince: string | null;
  usersCreated: number;
  loginSuccess: number;
  loginFailed: number;
  successRate: number;
  otpUsage: number;
  passkeyUsage: number;
  events: number;
}

export function useLifetimeMetrics() {
  return useQuery({
    queryKey: ["lifetimeMetrics"],
    queryFn: () =>
      apiFetch<LifetimeMetricsResponse>("/internal/metrics/lifetime"),
    // An API older than the route answers 404, which a retry cannot change.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 3,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}
