/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { describe, expect, it } from "vitest";
import { parseUserFilters, setActivityParams } from "./userFilters";

const NOW = Date.parse("2026-12-24T12:00:00.000Z");

describe("parseUserFilters", () => {
  it("reads the filters a URL carries", () => {
    expect(
      parseUserFilters(
        new URLSearchParams(
          "role=admin&verified=false&activity=last_7d&sort=lastLogin&order=desc",
        ),
      ),
    ).toEqual({
      role: "admin",
      verified: false,
      activity: "last_7d",
      sort: { key: "lastLogin", order: "desc" },
    });
  });

  it("drops values it does not know, which the API would refuse", () => {
    expect(
      parseUserFilters(
        new URLSearchParams("verified=maybe&activity=soon&sort=phone"),
      ),
    ).toEqual({
      role: undefined,
      verified: undefined,
      activity: undefined,
      sort: null,
    });
  });
});

describe("setActivityParams", () => {
  it.each([
    ["active_session", "activeSession=true"],
    ["last_24h", "signedInSince=2026-12-23T12:00:00.000Z"],
    ["last_7d", "signedInSince=2026-12-17T12:00:00.000Z"],
    ["last_30d", "signedInSince=2026-11-24T12:00:00.000Z"],
    ["inactive_30d", "notSignedInSince=2026-11-24T12:00:00.000Z"],
    ["never", "neverSignedIn=true"],
  ] as const)("maps %s", (activity, expected) => {
    const query = new URLSearchParams();
    setActivityParams(query, activity, NOW);

    expect(decodeURIComponent(query.toString())).toBe(expected);
  });
});
