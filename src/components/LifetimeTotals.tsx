/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { useLifetimeMetrics } from "../hooks/useLifetimeMetrics";
import { ApiError } from "../lib/api";
import { getErrorMessage } from "../lib/errorMessage";
import { Section } from "./Section";
import Skeleton from "./Skeleton";
import StatCard from "./StatCard";
import { StateMessage } from "./StateMessage";

function describeSince(countedSince: string | null) {
  if (!countedSince) return "Nothing has been counted yet.";

  const date = new Date(countedSince).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return `Counted since ${date}. Audit retention and deleted users do not lower these totals.`;
}

export default function LifetimeTotals() {
  const { data, isLoading, isError, error } = useLifetimeMetrics();

  // An API that predates lifetime totals has nothing to show here.
  if (isError && error instanceof ApiError && error.status === 404) {
    return null;
  }

  return (
    <Section
      title="Lifetime"
      description={
        data
          ? describeSince(data.countedSince)
          : "Totals since this deployment started counting. They do not follow the range selector."
      }
    >
      {isError ? (
        <StateMessage
          tone="error"
          title="Lifetime totals unavailable"
          description={getErrorMessage(error)}
        />
      ) : isLoading || !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="Users created"
            value={data.usersCreated.toLocaleString()}
            hint="Every account ever created, by any path"
          />
          <StatCard
            label="Successful sign-ins"
            value={data.loginSuccess.toLocaleString()}
            hint={`${(data.loginSuccess + data.loginFailed).toLocaleString()} total attempts, ${Math.round(data.successRate * 100)}% succeeded`}
          />
          <StatCard
            label="Passkey sign-ins"
            value={data.passkeyUsage.toLocaleString()}
            hint="WebAuthn sign-ins that succeeded"
          />
          <StatCard
            label="OTP codes sent"
            value={data.otpUsage.toLocaleString()}
            hint="One-time codes issued by email or SMS"
          />
          <StatCard
            label="Audit events"
            value={data.events.toLocaleString()}
            hint="Every event recorded, of any type"
          />
        </div>
      )}
    </Section>
  );
}
