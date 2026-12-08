/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../lib/api";
import LifetimeTotals from "./LifetimeTotals";

const useLifetimeMetrics = vi.hoisted(() => vi.fn());

vi.mock("../hooks/useLifetimeMetrics", () => ({ useLifetimeMetrics }));

const totals = {
  countedSince: "2026-01-15T12:00:00.000Z",
  usersCreated: 1200,
  loginSuccess: 9000,
  loginFailed: 1000,
  successRate: 0.9,
  otpUsage: 3000,
  passkeyUsage: 5000,
  events: 40000,
};

describe("LifetimeTotals", () => {
  beforeEach(() => {
    useLifetimeMetrics.mockReset();
  });

  it("shows each lifetime total with the date counting started", () => {
    useLifetimeMetrics.mockReturnValue({ data: totals });

    render(<LifetimeTotals />);

    expect(screen.getByText("Lifetime")).toBeInTheDocument();
    expect(screen.getByText(/Counted since/)).toBeInTheDocument();
    expect(screen.getByText((1200).toLocaleString())).toBeInTheDocument();
    expect(screen.getByText((9000).toLocaleString())).toBeInTheDocument();
    expect(
      screen.getByText(
        `${(10000).toLocaleString()} total attempts, 90% succeeded`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText((5000).toLocaleString())).toBeInTheDocument();
    expect(screen.getByText((3000).toLocaleString())).toBeInTheDocument();
    expect(screen.getByText((40000).toLocaleString())).toBeInTheDocument();
  });

  it("says nothing has been counted on a fresh deployment", () => {
    useLifetimeMetrics.mockReturnValue({
      data: { ...totals, countedSince: null, usersCreated: 0 },
    });

    render(<LifetimeTotals />);

    expect(
      screen.getByText("Nothing has been counted yet."),
    ).toBeInTheDocument();
  });

  it("shows placeholders while loading", () => {
    useLifetimeMetrics.mockReturnValue({ isLoading: true });

    const { container } = render(<LifetimeTotals />);

    expect(
      screen.getByText(/do not follow the range selector/),
    ).toBeInTheDocument();
    expect(container.querySelectorAll(".h-32")).toHaveLength(5);
  });

  it("renders nothing against an API that predates lifetime totals", () => {
    useLifetimeMetrics.mockReturnValue({
      isError: true,
      error: new ApiError("Not found", 404),
    });

    const { container } = render(<LifetimeTotals />);

    expect(container).toBeEmptyDOMElement();
  });

  it("reports any other failure", () => {
    useLifetimeMetrics.mockReturnValue({
      isError: true,
      error: new ApiError("Server error", 500),
    });

    render(<LifetimeTotals />);

    expect(screen.getByText("Lifetime totals unavailable")).toBeInTheDocument();
  });
});
