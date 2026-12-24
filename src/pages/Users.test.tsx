/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Users from "./Users";

const mocks = vi.hoisted(() => ({
  useUsers: vi.fn(),
  useRoles: vi.fn(),
  useDeleteUser: vi.fn(),
  useAdminPermissions: vi.fn(),
  useStepUpGuard: vi.fn(),
  useToast: vi.fn(),
  useConfirm: vi.fn(),
  navigate: vi.fn(),
  deleteMutate: vi.fn(),
  ensureStepUp: vi.fn(),
  confirm: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock("../hooks/useUsers", () => ({
  useUsers: mocks.useUsers,
}));

vi.mock("../hooks/useRoles", () => ({
  useRoles: mocks.useRoles,
}));

vi.mock("../hooks/useDeleteUser", () => ({
  useDeleteUser: mocks.useDeleteUser,
}));

vi.mock("../hooks/useAdminPermissions", () => ({
  useAdminPermissions: mocks.useAdminPermissions,
}));

vi.mock("../hooks/useStepUpGuard", () => ({
  useStepUpGuard: mocks.useStepUpGuard,
}));

vi.mock("../hooks/useToast", () => ({
  useToast: mocks.useToast,
}));

vi.mock("../hooks/useConfirm", () => ({
  useConfirm: mocks.useConfirm,
}));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => mocks.navigate,
}));

const users = [
  {
    id: "user_1",
    email: "ada@example.com",
    roles: ["admin:read"],
    verified: true,
    lastLogin: new Date().toISOString(),
  },
  {
    id: "user_2",
    email: "grace@example.com",
    roles: ["member"],
    verified: false,
    lastLogin: null,
  },
];

function renderPage(path = "/users") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Users />
    </MemoryRouter>,
  );
}

describe("Users", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.values(mocks).forEach((mock) => mock.mockReset?.());
    mocks.useRoles.mockReturnValue({ data: { roles: ["user", "admin"] } });

    mocks.useUsers.mockReturnValue({
      data: { users, total: 2, appliedFilters: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });
    mocks.useDeleteUser.mockReturnValue({ mutate: mocks.deleteMutate });
    mocks.useAdminPermissions.mockReturnValue({
      canRead: true,
      canWrite: true,
    });
    mocks.ensureStepUp.mockResolvedValue(true);
    mocks.useStepUpGuard.mockReturnValue(mocks.ensureStepUp);
    mocks.confirm.mockResolvedValue(true);
    mocks.useConfirm.mockReturnValue(mocks.confirm);
    mocks.useToast.mockReturnValue({
      success: mocks.toastSuccess,
      error: mocks.toastError,
    });
  });

  it("lists the users returned by the query", () => {
    renderPage();

    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(screen.getByText("grace@example.com")).toBeInTheDocument();
  });

  it("surfaces a load failure with a retry", () => {
    mocks.useUsers.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error("The request was invalid."),
      refetch: mocks.refetch,
    });

    renderPage();

    expect(screen.getByText("Could not load users")).toBeInTheDocument();
    expect(screen.queryByText("ada@example.com")).not.toBeInTheDocument();
  });

  it("hides destructive controls and warns when access is read-only", () => {
    mocks.useAdminPermissions.mockReturnValue({
      canRead: true,
      canWrite: false,
    });

    renderPage();

    expect(screen.getByText("Read-only access")).toBeInTheDocument();
    expect(screen.queryByTitle("Delete")).not.toBeInTheDocument();
  });

  it("requires confirmation and step-up before deleting a user", async () => {
    renderPage();

    fireEvent.click(screen.getAllByTitle("Delete")[0]);

    await waitFor(() => expect(mocks.ensureStepUp).toHaveBeenCalled());
    expect(mocks.deleteMutate).toHaveBeenCalledWith(
      "user_1",
      expect.any(Object),
    );
  });

  it("does not delete when the confirmation is dismissed", async () => {
    mocks.confirm.mockResolvedValue(false);

    renderPage();

    fireEvent.click(screen.getAllByTitle("Delete")[0]);

    await waitFor(() => expect(mocks.deleteMutate).not.toHaveBeenCalled());
    expect(mocks.ensureStepUp).not.toHaveBeenCalled();
  });

  it("does not delete when step-up verification fails", async () => {
    mocks.ensureStepUp.mockResolvedValue(false);

    renderPage();

    fireEvent.click(screen.getAllByTitle("Delete")[0]);

    await waitFor(() => expect(mocks.ensureStepUp).toHaveBeenCalled());
    expect(mocks.deleteMutate).not.toHaveBeenCalled();
  });

  it("reports the outcome of a delete through toasts", async () => {
    renderPage();

    fireEvent.click(screen.getAllByTitle("Delete")[0]);

    await waitFor(() => expect(mocks.deleteMutate).toHaveBeenCalled());

    const callbacks = mocks.deleteMutate.mock.calls[0][1] as {
      onSuccess: () => void;
      onError: (error: Error) => void;
    };

    callbacks.onSuccess();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "User deleted",
      "ada@example.com was removed.",
    );

    callbacks.onError(new Error("Not allowed"));
    expect(mocks.toastError).toHaveBeenCalledWith(
      "User deletion failed",
      "Not allowed",
    );
  });

  it("steps back a page when the last row on it is deleted", async () => {
    // One row left, and the table is on page 2.
    mocks.useUsers.mockReturnValue({
      data: { users: [users[0]], total: 26 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    fireEvent.click(screen.getAllByTitle("Delete")[0]);

    await waitFor(() => expect(mocks.deleteMutate).toHaveBeenCalled());

    const callbacks = mocks.deleteMutate.mock.calls[0][1] as {
      onSuccess: () => void;
    };
    callbacks.onSuccess();

    // Without this the offset points past the end of the result set: the table
    // renders its empty state with Next disabled and the screen looks broken.
    await waitFor(() =>
      expect(mocks.useUsers).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 0 }),
      ),
    );
  });

  it("labels the summary tiles as describing the current page", () => {
    renderPage();

    expect(screen.getByText("Verified On Page")).toBeInTheDocument();
    expect(screen.getByText("Admins On Page")).toBeInTheDocument();
    expect(screen.getByText("Active On Page")).toBeInTheDocument();
    // The one tile that genuinely covers the whole result set keeps its wording.
    expect(screen.getByText("Matched Users")).toBeInTheDocument();
  });

  it("filters every user by column and goes back to the first page", () => {
    mocks.useUsers.mockReturnValue({
      data: { users, total: 300, appliedFilters: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    fireEvent.change(screen.getByLabelText("Filter by Last Sign-in"), {
      target: { value: "active_session" },
    });
    fireEvent.change(screen.getByLabelText("Filter by Access"), {
      target: { value: "admin" },
    });
    fireEvent.change(screen.getByLabelText("Filter by State"), {
      target: { value: "true" },
    });

    expect(mocks.useUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({
        activity: "active_session",
        role: "admin",
        verified: true,
        offset: 0,
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(mocks.useUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({
        activity: undefined,
        role: undefined,
        verified: undefined,
      }),
    );
  });

  it("restores the filters a URL carries", () => {
    renderPage("/users?q=ada&activity=never&sort=email&order=desc");

    expect(mocks.useUsers).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "ada",
        activity: "never",
        sort: { key: "email", order: "desc" },
      }),
    );
  });

  it("asks for a bigger page", () => {
    renderPage();

    fireEvent.change(screen.getByLabelText("Rows per page"), {
      target: { value: "100" },
    });

    expect(mocks.useUsers).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 100, offset: 0 }),
    );
  });

  it("offers no column filters against an API that would ignore them", () => {
    mocks.useUsers.mockReturnValue({
      data: { users, total: 2 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: mocks.refetch,
    });

    renderPage();

    expect(
      screen.getByText("Column filters need a newer API"),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Filter by State")).not.toBeInTheDocument();
  });
});
