/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { expect, test } from "../fixtures";
import { drainRetries, expectErrorState, statCard } from "../helpers";
import {
  makeDashboardMetrics,
  makeFunnelMetrics,
  makeTimeseries,
} from "../factories";

test.describe("Overview", () => {
  test("renders the seeded deployment metrics", async ({ page, signInAs }) => {
    await signInAs("writeAdmin");

    await expect(
      page.getByRole("heading", { name: "Overview", level: 1 }),
    ).toBeVisible();

    // Asserted through the labelled tile rather than by hunting for a bare
    // number, which any other tile could also render.
    await expect(statCard(page, "Users")).toContainText("128");
    await expect(statCard(page, "Users")).toContainText(
      "7 new in the last 24 hours",
    );
  });

  test("renders the lifetime totals beside the ranged figures", async ({
    page,
    signInAs,
  }) => {
    await signInAs("writeAdmin");

    await expect(
      page.getByRole("heading", { name: "Lifetime", level: 2 }),
    ).toBeVisible();
    await expect(statCard(page, "Users created")).toContainText("1,342");
    await expect(statCard(page, "Successful sign-ins")).toContainText(
      "51,000 total attempts, 95% succeeded",
    );
    await expect(statCard(page, "Audit events")).toContainText("210,000");
  });

  test("renders both charts without a runtime error", async ({
    page,
    signInAs,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await signInAs("writeAdmin");

    await expect(
      page.getByRole("heading", { name: "Login Activity" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Event Distribution" }),
    ).toBeVisible();

    // Recharts renders into SVG, so the chart either drew or it did not.
    await expect(page.locator(".recharts-wrapper").first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("reaches the investigation destinations", async ({ page, signInAs }) => {
    await signInAs("writeAdmin");

    await page.getByRole("button", { name: "Open Security" }).click();
    await expect(page).toHaveURL(/\/security$/);

    await page.goBack();
    await page.getByRole("button", { name: "Review Users" }).click();
    await expect(page).toHaveURL(/\/users$/);

    await page.goBack();
    await page.getByRole("button", { name: "Inspect Events" }).click();
    await expect(page).toHaveURL(/\/events$/);
  });

  test("shows skeletons while the metrics are in flight", async ({
    page,
    api,
    signInAs,
  }) => {
    let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    api.get("/internal/metrics/dashboard", async () => {
      await held;
      return { json: makeDashboardMetrics() };
    });

    await signInAs("writeAdmin");
    await expect(page.getByRole("navigation")).toBeVisible();

    await expect(page.getByText("Current storage footprint")).toBeHidden();

    release?.();

    await expect(page.getByText("Current storage footprint")).toBeVisible();
  });

  test("renders cleanly against an empty deployment", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/internal/metrics/dashboard", {
      json: makeDashboardMetrics({
        totalUsers: 0,
        activeSessions: 0,
        newUsers24h: 0,
        loginSuccess24h: 0,
        loginFailed24h: 0,
        successRate24h: 0,
        passkeyUsage24h: 0,
        databaseSize: 0,
      }),
    });
    api.get("/internal/auth-events/timeseries", { json: { timeseries: [] } });
    api.get("/internal/auth-events/summary", { json: { summary: [] } });

    await signInAs("writeAdmin");

    // With no attempts there is no rate to report. Deriving one anyway put
    // "100%" next to "Elevated enough to merit review" on the landing screen,
    // which reads as a complete authentication outage.
    await expect(statCard(page, "Failure Rate")).toContainText("n/a");
    await expect(statCard(page, "Failure Rate")).toContainText(
      "No authentication attempts in this window",
    );
  });

  test("renders the passwordless funnel with the count behind each figure", async ({
    page,
    signInAs,
  }) => {
    await signInAs("writeAdmin");

    await expect(
      page.getByRole("heading", { name: "Passwordless Funnel" }),
    ).toBeVisible();

    await expect(statCard(page, "Time to registration")).toContainText(
      "1m 24s",
    );
    await expect(statCard(page, "Time to registration")).toContainText(
      "p90 4m 21s across 412 registrations",
    );
    await expect(statCard(page, "Passkey adoption")).toContainText("59%");
    await expect(statCard(page, "Passkey adoption")).toContainText(
      "301 of 512 accounts",
    );
  });

  test("follows the range selector for the funnel", async ({
    page,
    api,
    signInAs,
  }) => {
    const windows: string[] = [];

    api.get("/internal/metrics/funnel", ({ url }) => {
      windows.push(url.search);
      return { json: makeFunnelMetrics() };
    });

    await signInAs("writeAdmin");
    await expect(
      page.getByRole("heading", { name: "Passwordless Funnel" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "7d" }).click();

    await expect.poll(() => windows.length).toBeGreaterThanOrEqual(2);

    const [first, second] = windows.slice(-2).map((search) => {
      const params = new URLSearchParams(search);
      return (
        new Date(params.get("to")!).getTime() -
        new Date(params.get("from")!).getTime()
      );
    });

    expect(first).toBe(24 * 60 * 60 * 1000);
    expect(second).toBe(7 * 24 * 60 * 60 * 1000);
  });

  test("renders the sign-in outcomes with the drop-off and each breakdown", async ({
    page,
    signInAs,
  }) => {
    await signInAs("writeAdmin");

    await expect(
      page.getByRole("heading", { name: "Sign-in Outcomes" }),
    ).toBeVisible();

    await expect(statCard(page, "Sign-in success")).toContainText("95%");
    await expect(statCard(page, "Sign-in success")).toContainText(
      "371 got in, 21 did not",
    );
    await expect(statCard(page, "Gave up early")).toContainText("24");
    await expect(statCard(page, "Failed and stopped")).toContainText("17");

    const byDevice = page.getByRole("group", { name: "By device" });
    await expect(byDevice).toContainText("iOS");
    await expect(byDevice).toContainText("202 of 206");
    await expect(
      page.getByRole("group", { name: "By mail provider" }),
    ).toContainText("Other domains");
  });

  test("keeps the page up when only the sign-in query fails", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/internal/metrics/sign-ins", {
      status: 500,
      json: { error: "sign-ins unavailable" },
    });

    await signInAs("writeAdmin");
    await drainRetries(page);

    await expect(page.getByText("Sign-in metrics unavailable")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Passwordless Funnel" }),
    ).toBeVisible();
  });

  test("keeps the page up when only the funnel query fails", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/internal/metrics/funnel", {
      status: 500,
      json: { error: "funnel unavailable" },
    });

    await signInAs("writeAdmin");
    await drainRetries(page);

    await expect(page.getByText("Funnel metrics unavailable")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Login Activity" }),
    ).toBeVisible();
  });

  test("surfaces a failed metrics query", async ({ page, api, signInAs }) => {
    api.get("/internal/metrics/dashboard", {
      status: 500,
      json: { error: "metrics unavailable" },
    });

    await signInAs("writeAdmin");
    await drainRetries(page);

    await expectErrorState(page, "Could not load overview metrics");
  });

  test("keeps the page up when only a chart query fails", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/internal/auth-events/timeseries", {
      status: 500,
      json: { error: "timeseries unavailable" },
    });

    await signInAs("writeAdmin");
    await drainRetries(page);

    await expect(page.getByText("Login activity unavailable")).toBeVisible();
    // The rest of the screen is still worth reading.
    await expect(
      page.getByRole("heading", { name: "Event Distribution" }),
    ).toBeVisible();
  });

  test("refreshes every panel from one control", async ({
    page,
    api,
    signInAs,
  }) => {
    await signInAs("writeAdmin");
    await expect(page.getByRole("navigation")).toBeVisible();

    api.get("/internal/metrics/dashboard", {
      json: makeDashboardMetrics({ totalUsers: 999 }),
    });
    api.get("/internal/auth-events/timeseries", { json: makeTimeseries(3) });

    await page.getByRole("button", { name: /refresh/i }).click();

    await expect(page.getByText("999")).toBeVisible();
  });
});

test.describe("Overview with a ranged API", () => {
  test("sends the range to the metrics endpoint and labels tiles by it", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/internal/metrics/dashboard", ({ url }) => ({
      ...makeDashboardMetrics(),
      window: {
        from: url.searchParams.get("from") ?? "",
        to: url.searchParams.get("to") ?? "",
      },
      newUsers: 42,
      loginSuccess: 900,
      loginFailed: 100,
      successRate: 0.9,
      otpUsage: 50,
      passkeyUsage: 600,
    }));

    await signInAs("writeAdmin", "/?range=7d");

    await expect(statCard(page, "Users")).toContainText("42 new in");
    await expect(
      page.getByText("24h auth attempts (fixed window)"),
    ).toHaveCount(0);

    const call = api.lastCall("GET", "/internal/metrics/dashboard");
    const params = new URL(call!.url).searchParams;
    expect(params.get("from")).not.toBeNull();
    expect(params.get("to")).not.toBeNull();
  });

  test("warns while store review accounts are enabled", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/admin/review-accounts", {
      json: {
        enabled: true,
        emails: ["review@example.com"],
        codeConfigured: true,
        recentSignIns: {
          days: 30,
          count: 4,
          failedVerifications: 0,
          lastSignInAt: null,
        },
      },
    });

    await signInAs("writeAdmin");

    await expect(
      page.getByText("Store review accounts are enabled"),
    ).toBeVisible();
    await expect(page.getByText(/used to sign in 4 times/)).toBeVisible();
  });
});
