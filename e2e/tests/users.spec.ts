/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { expect, test } from "../fixtures";
import {
  confirmDialog,
  dismissDialog,
  drainRetries,
  expectErrorState,
  expectToast,
  statCard,
} from "../helpers";
import { makeMeUser, makeStepUpStatus, makeUser } from "../factories";
import type { MockApi } from "../mockApi";

const DIRECTORY = [
  makeUser({
    id: "user_1",
    email: "ada@example.com",
    roles: ["user"],
    verified: true,
  }),
  makeUser({
    id: "user_2",
    email: "grace@example.com",
    roles: ["admin:read"],
    phone: null,
    verified: false,
  }),
];

/**
 * A directory the mutations actually change.
 *
 * Swapping a registration mid-test races the background refetch, so a row could
 * disappear before it was clicked. Holding the list here makes the assertions
 * describe the deployment rather than the order the mocks were registered in.
 */
function seedDirectory(api: MockApi, users = [...DIRECTORY]) {
  const directory = [...users];

  api.get("/admin/users", ({ url }) => {
    const search = url.searchParams.get("search");
    const role = url.searchParams.get("role");
    const matched = directory.filter(
      (user) =>
        (!search || user.email.includes(search)) &&
        (!role || user.roles?.includes(role)),
    );

    return {
      json: { users: matched, total: matched.length, appliedFilters: [] },
    };
  });

  api.post("/admin/users", ({ payload }) => {
    const created = makeUser(payload as Record<string, never>);
    directory.push(created);
    return { json: created };
  });

  api.delete("/admin/users", ({ payload }) => {
    const { userId } = payload as { userId: string };
    const index = directory.findIndex((user) => user.id === userId);
    if (index >= 0) directory.splice(index, 1);
    return { json: { message: "User deleted" } };
  });

  return directory;
}

test.describe("Users directory", () => {
  test("lists users with their roles and verification state", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");

    await expect(page.getByText("ada@example.com")).toBeVisible();
    await expect(page.getByRole("cell").getByText("admin:read")).toBeVisible();
    await expect(page.getByText("No phone on record")).toBeVisible();
    await expect(statCard(page, "Matched Users")).toContainText("2");
  });

  test("searches the directory server-side and debounces the input", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");
    await expect(page.getByText("ada@example.com")).toBeVisible();

    await page.getByPlaceholder("Search by email or phone").fill("grace");

    await expect(page.getByText("ada@example.com")).toBeHidden();
    await expect(page.getByText("grace@example.com")).toBeVisible();

    // Debounced, so the five keystrokes are not five requests.
    const searches = api
      .recordedCalls("GET", "/admin/users")
      .filter((call) => call.url.includes("search="));
    expect(searches.length).toBeLessThan(5);
  });

  test("filters by column and keeps the filter after opening a user", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");
    await page.getByLabel("Filter by Access").selectOption("admin:read");

    await expect(page.getByText("ada@example.com")).toBeHidden();
    await page.getByRole("button", { name: /^grace@example\.com\s/ }).click();
    await expect(page).toHaveURL(/\/users\/user_2$/);

    await page.goBack();
    await expect(page.getByLabel("Filter by Access")).toHaveValue("admin:read");
    await expect(page.getByText("ada@example.com")).toBeHidden();
  });

  test("says when a search matched nothing", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");
    await page.getByPlaceholder("Search by email or phone").fill("nobody");

    await expect(page.getByText("No users match these filters")).toBeVisible();
  });

  test("opens a user from the directory", async ({ page, api, signInAs }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");

    // The identity button's accessible name concatenates the email, phone, and
    // id, so it is neither the bare address nor any of the row's actions.
    await page.getByRole("button", { name: /^ada@example\.com\s/ }).click();

    await expect(page).toHaveURL(/\/users\/user_1$/);
  });

  test("renders an empty directory cleanly", async ({
    page,
    api,
    signInAs,
  }) => {
    api.get("/admin/users", { json: { users: [], total: 0 } });

    await signInAs("writeAdmin", "/users");

    await expect(page.getByText("No users in the directory")).toBeVisible();
    await expect(
      page.getByText("Create your first user to start managing access"),
    ).toBeVisible();
  });

  test("surfaces a failed load", async ({ page, api, signInAs }) => {
    api.get("/admin/users", {
      status: 500,
      json: { error: "directory unavailable" },
    });

    await signInAs("writeAdmin", "/users");
    await drainRetries(page);

    await expectErrorState(page, "Could not load users");
  });

  test("keeps the pinned actions column clear of what scrolls under it", async ({
    page,
    api,
    signInAs,
  }) => {
    // Narrow enough that the filter columns run beneath the actions column.
    await page.setViewportSize({ width: 1024, height: 900 });
    seedDirectory(api);
    await signInAs("writeAdmin", "/users");

    const table = page.getByRole("table");
    const header = table.getByRole("columnheader", { name: "Actions" });
    const row = table.getByRole("row").filter({ hasText: "ada@example.com" });
    const cell = row.getByRole("cell").last();

    await expect(table.getByLabel("Filter by Last Sign-in")).toBeAttached();
    expect(
      await table.evaluate(
        (el) => el.parentElement!.scrollWidth > el.parentElement!.clientWidth,
      ),
    ).toBe(true);

    for (const pinned of [header, cell]) {
      const uncovered = await pinned.evaluate((el) => {
        const own = el.getBoundingClientRect();
        const siblings = [...el.parentElement!.children].map((child) =>
          child.getBoundingClientRect(),
        );
        return {
          above: own.top - Math.min(...siblings.map((box) => box.top)),
          below: Math.max(...siblings.map((box) => box.bottom)) - own.bottom,
        };
      });
      expect(uncovered.above).toBeLessThanOrEqual(1);
      expect(uncovered.below).toBeLessThanOrEqual(1);
    }
  });

  test("tints rows on hover and selection, pinned actions included", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);
    await signInAs("writeAdmin", "/users");

    const row = page
      .getByRole("table")
      .getByRole("row")
      .filter({ hasText: "ada@example.com" });
    const pinned = row.getByRole("cell").last();
    const background = async () => {
      // Read once the colour transition has finished.
      await row.evaluate((el) =>
        Promise.all(el.getAnimations().map((animation) => animation.finished)),
      );
      const colour = await row.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      await expect(pinned).toHaveCSS("background-color", colour);
      return colour;
    };

    await expect(row).toBeVisible();
    await page.mouse.move(0, 0);
    const resting = await background();

    await row.hover();
    const hovered = await background();

    await row.getByRole("checkbox").check();
    const selectedHovered = await background();

    await page.mouse.move(0, 0);
    const selected = await background();

    expect(new Set([resting, hovered, selected, selectedHovered]).size).toBe(4);
    // A translucent tint would let scrolled columns show through the pinned cell.
    for (const colour of [hovered, selected, selectedHovered]) {
      expect(colour).not.toMatch(/rgba|\//);
    }
  });
});

test.describe("create user", () => {
  test("validates, submits, and reports success", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");
    await page.getByRole("button", { name: "Create User" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // An email alone is not enough: a user with no role can do nothing.
    await expect(dialog.getByRole("button", { name: "Create" })).toBeDisabled();

    await dialog.getByLabel("Email").fill("hopper@example.com");
    await expect(dialog.getByRole("button", { name: "Create" })).toBeDisabled();

    await dialog.getByRole("button", { name: "user", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Create" })).toBeEnabled();

    await dialog.getByRole("button", { name: "Create" }).click();

    await expectToast(page, "User created");
    // Scoped to the directory: the success toast names the address too.
    await expect(
      page.getByRole("main").getByText("hopper@example.com"),
    ).toBeVisible();
    expect(api.lastCall("POST", "/admin/users")?.payload).toMatchObject({
      email: "hopper@example.com",
      roles: ["user"],
    });
  });

  test("reports a creation the API refused", async ({
    page,
    api,
    signInAs,
  }) => {
    api.post("/admin/users", {
      status: 409,
      json: { error: "User already exists" },
    });

    await signInAs("writeAdmin", "/users");
    await page.getByRole("button", { name: "Create User" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill("ada@example.com");
    await dialog.getByRole("button", { name: "user", exact: true }).click();
    await dialog.getByRole("button", { name: "Create" }).click();

    await expectToast(page, "User creation failed");
    // The dialog stays open so the operator can correct the value.
    await expect(dialog).toBeVisible();
  });

  test("aborts without mutating when step-up fails", async ({ page, api }) => {
    api.get("/users/me", {
      json: {
        user: makeMeUser({ roles: ["admin:write"] }),
        credentials: [],
        organizations: [],
        activeOrganization: null,
      },
    });
    api.get("/step-up/status", { json: makeStepUpStatus({ fresh: false }) });

    await page.goto("/users");
    await page.getByRole("button", { name: "Create User" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill("hopper@example.com");
    await dialog.getByRole("button", { name: "user", exact: true }).click();
    await dialog.getByRole("button", { name: "Create" }).click();

    await expectToast(page, /security key or authenticator is required/i);
    expect(api.recordedCalls("POST", "/admin/users")).toHaveLength(0);
  });
});

test.describe("delete user", () => {
  test("confirms, deletes, and removes the row", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");
    await expect(page.getByText("ada@example.com")).toBeVisible();

    await page.getByRole("button", { name: "Delete ada@example.com" }).click();
    await confirmDialog(page, "Delete");

    await expectToast(page, "User deleted");
    // Scoped to the directory: the toast names the address it removed.
    await expect(
      page.getByRole("main").getByText("ada@example.com"),
    ).toBeHidden();

    // The API takes the id in the body rather than in the path.
    expect(api.lastCall("DELETE", "/admin/users")?.payload).toEqual({
      userId: "user_1",
    });
  });

  test("sends nothing when the confirmation is dismissed", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);

    await signInAs("writeAdmin", "/users");

    await page.getByRole("button", { name: "Delete ada@example.com" }).click();
    await dismissDialog(page);

    expect(api.recordedCalls("DELETE", "/admin/users")).toHaveLength(0);
  });

  test("reports a deletion the API refused", async ({
    page,
    api,
    signInAs,
  }) => {
    seedDirectory(api);
    api.delete("/admin/users", {
      status: 409,
      json: { error: "User owns an organization" },
    });

    await signInAs("writeAdmin", "/users");

    await page.getByRole("button", { name: "Delete ada@example.com" }).click();
    await confirmDialog(page, "Delete");

    await expectToast(page, "User deletion failed");
    await expect(
      page.getByRole("main").getByText("ada@example.com"),
    ).toBeVisible();
  });
});
