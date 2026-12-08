/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { StrictMode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { SeamlessAuthError } from "@seamless-auth/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MagicLinkVerification from "./MagicLinkVerification";

const mocks = vi.hoisted(() => ({
  auth: {
    markSignedIn: vi.fn(),
    refreshSession: vi.fn(),
  },
  client: {
    verifyMagicLink: vi.fn(),
    confirmMagicLink: vi.fn(),
    checkMagicLink: vi.fn(),
  },
}));

vi.mock("@seamless-auth/react", () => ({
  useAuth: () => mocks.auth,
  useAuthClient: () => mocks.client,
}));

class MockBroadcastChannel {
  close = vi.fn();
  postMessage = vi.fn();
}

const ok = { data: { message: "Success" }, error: null };
const signedOut = {
  data: null,
  error: new SeamlessAuthError("Unauthorized", 401),
};

function heldFor(sameDevice?: boolean) {
  return {
    data: null,
    error: new SeamlessAuthError("confirmation_required", 409, {
      error: "confirmation_required",
      message: "Confirm",
      requestedFrom: {
        deviceClass: "windows",
        requestedAt: "2026-10-18T12:00:00.000Z",
      },
      ...(sameDevice === undefined ? {} : { sameDevice }),
    }),
  };
}

// The page remembers each token for the life of the module, so every test
// uses its own.
let tokenCount = 0;
function nextToken() {
  tokenCount += 1;
  return `token${tokenCount}`;
}

function Address() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="address">{`${pathname}${search}${hash}`}</p>;
}

function renderAt(url: string, { strict = false } = {}) {
  const tree = (
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/verify-magiclink"
          element={
            <>
              <MagicLinkVerification />
              <Address />
            </>
          }
        />
        <Route path="/" element={<div>Dashboard destination</div>} />
        <Route path="/login" element={<div>Login page</div>} />
      </Routes>
    </MemoryRouter>
  );

  render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe("MagicLinkVerification", () => {
  beforeEach(() => {
    mocks.auth.markSignedIn.mockReset();
    mocks.auth.refreshSession.mockReset();
    mocks.auth.refreshSession.mockResolvedValue(ok);
    mocks.client.verifyMagicLink.mockReset();
    mocks.client.confirmMagicLink.mockReset();
    mocks.client.checkMagicLink.mockReset();
    mocks.client.checkMagicLink.mockResolvedValue(ok);

    vi.stubGlobal("BroadcastChannel", MockBroadcastChannel);
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("signs in when an older API verifies the link on its own", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(ok);

    renderAt(`/verify-magiclink?token=${token}`);

    expect(
      await screen.findByText("Dashboard destination"),
    ).toBeInTheDocument();
    expect(mocks.client.verifyMagicLink).toHaveBeenCalledWith(token);
    expect(mocks.client.confirmMagicLink).not.toHaveBeenCalled();
    expect(mocks.auth.markSignedIn).toHaveBeenCalled();
    expect(mocks.auth.refreshSession).toHaveBeenCalled();
  });

  it("confirms with the code from the fragment on the device that asked", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(true));
    mocks.client.confirmMagicLink.mockResolvedValue(ok);

    renderAt(`/verify-magiclink?token=${token}#code=c0de`);

    expect(
      await screen.findByText("Dashboard destination"),
    ).toBeInTheDocument();
    expect(mocks.client.confirmMagicLink).toHaveBeenCalledWith(token, "c0de");
    expect(
      screen.queryByRole("heading", { name: "Confirm this sign-in" }),
    ).not.toBeInTheDocument();
    expect(mocks.auth.markSignedIn).toHaveBeenCalled();
  });

  it("takes the code out of the address", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(false));

    renderAt(`/verify-magiclink?token=${token}#code=c0de`);

    await screen.findByRole("heading", { name: "Confirm this sign-in" });
    expect(screen.getByTestId("address")).toHaveTextContent(
      `/verify-magiclink?token=${token}`,
    );
    expect(screen.getByTestId("address")).not.toHaveTextContent("c0de");
  });

  it("spends the link once under StrictMode", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(true));
    mocks.client.confirmMagicLink.mockResolvedValue(ok);

    renderAt(`/verify-magiclink?token=${token}#code=c0de`, { strict: true });

    expect(
      await screen.findByText("Dashboard destination"),
    ).toBeInTheDocument();
    expect(mocks.client.verifyMagicLink).toHaveBeenCalledTimes(1);
    expect(mocks.client.confirmMagicLink).toHaveBeenCalledTimes(1);
  });

  it("fails a link that carried no code when the API refuses it", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(true));
    mocks.client.confirmMagicLink.mockResolvedValue({
      data: null,
      error: new SeamlessAuthError("code required", 400, {
        error: "invalid_request",
      }),
    });

    renderAt(`/verify-magiclink?token=${token}`);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Magic-link verification failed.",
    );
    expect(mocks.client.confirmMagicLink).toHaveBeenCalledWith(
      token,
      undefined,
    );
    expect(mocks.auth.markSignedIn).not.toHaveBeenCalled();
  });

  it("sends the reader back when this browser has no session to collect", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue(ok);
    mocks.auth.refreshSession.mockResolvedValue(signedOut);

    renderAt(`/verify-magiclink?token=${nextToken()}`);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Return to that browser",
    );
    expect(mocks.auth.markSignedIn).not.toHaveBeenCalled();
  });

  it("offers a way back to sign in when verification fails", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue({
      data: null,
      error: new SeamlessAuthError("expired", 400),
    });

    renderAt(`/verify-magiclink?token=${nextToken()}`);

    // The screen used to show the failure and nothing else, so a stale link was
    // a dead end escapable only by editing the URL.
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Magic-link verification failed.");
    expect(alert).toHaveTextContent("may have expired or already been used");

    fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("reports a link with no token", async () => {
    renderAt("/verify-magiclink");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Missing magic-link token.",
    );
    expect(mocks.client.verifyMagicLink).not.toHaveBeenCalled();
  });

  it("asks before signing in a device that requested the link elsewhere", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(false));

    renderAt(`/verify-magiclink?token=${nextToken()}#code=c0de`);

    expect(
      await screen.findByRole("heading", { name: "Confirm this sign-in" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/requested from a Windows PC/)).toBeInTheDocument();
    expect(mocks.client.confirmMagicLink).not.toHaveBeenCalled();
    expect(mocks.auth.markSignedIn).not.toHaveBeenCalled();
    expect(mocks.auth.refreshSession).not.toHaveBeenCalled();
  });

  it("asks on an older API that leaves sameDevice out", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor());

    renderAt(`/verify-magiclink?token=${nextToken()}`);

    expect(
      await screen.findByRole("heading", { name: "Confirm this sign-in" }),
    ).toBeInTheDocument();
    expect(mocks.client.confirmMagicLink).not.toHaveBeenCalled();
  });

  it("approves with the code and sends the reader back to the other device", async () => {
    const token = nextToken();
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(false));
    mocks.client.confirmMagicLink.mockResolvedValue(ok);

    renderAt(`/verify-magiclink?token=${token}#code=c0de`);
    fireEvent.click(
      await screen.findByRole("button", { name: "Yes, sign in that device" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Return to your other device",
    );
    expect(mocks.client.confirmMagicLink).toHaveBeenCalledWith(token, "c0de");
    expect(mocks.auth.markSignedIn).not.toHaveBeenCalled();
  });

  it("keeps the choice open when the confirmation is refused", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(false));
    mocks.client.confirmMagicLink.mockResolvedValue({
      data: null,
      error: new SeamlessAuthError("used", 400),
    });

    renderAt(`/verify-magiclink?token=${nextToken()}#code=c0de`);
    fireEvent.click(
      await screen.findByRole("button", { name: "Yes, sign in that device" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be approved",
    );
    expect(
      screen.getByRole("button", { name: "Yes, sign in that device" }),
    ).toBeEnabled();
  });

  it("signs nothing in when the reader declines", async () => {
    mocks.client.verifyMagicLink.mockResolvedValue(heldFor(false));

    renderAt(`/verify-magiclink?token=${nextToken()}#code=c0de`);
    fireEvent.click(
      await screen.findByRole("button", { name: "No, this wasn't me" }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "No one was signed in",
    );
    expect(mocks.client.confirmMagicLink).not.toHaveBeenCalled();
  });
});
