/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { useAuth, useAuthClient } from "@seamless-auth/react";
import {
  confirmMagicLinkSignIn,
  describeMagicLinkDevice,
  finishMagicLinkSignIn,
  parseMagicLinkUrl,
  verifyMagicLinkSignIn,
  type MagicLinkConfirmation,
  type MagicLinkVerification as Verification,
} from "@seamless-auth/client";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getLastProtectedRoute } from "../lib/lastRoute";
import { useToast } from "../hooks/useToast";

type SignInResult =
  | Exclude<Verification, { status: "verified" }>
  | { status: "signed-in" | "elsewhere" };

interface MagicLinkAttempt {
  code: string | null;
  result: Promise<SignInResult>;
}

// A link can be used once, and from API 0.24 a wrong or missing code spends it.
// Keyed by token so a second mount (StrictMode, or PublicAuthRoute swapping in
// its loading screen) reuses the first request instead of sending another, and
// still has the code after it has been taken out of the address bar.
const attempts = new Map<string, MagicLinkAttempt>();

/**
 * Where the emailed link lands: `?token=<token>#code=<code>`. The code sits in
 * the fragment so it never reaches a server log or a Referer. From API 0.24 the
 * verify call never signs in by itself, and the link is confirmed with the
 * code, at once when it was opened on the device that asked for it. Older APIs
 * ignore the code, and their links carry none.
 */
export default function MagicLinkVerification() {
  const authClient = useAuthClient();
  const { markSignedIn, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] =
    useState<MagicLinkConfirmation | null>(null);
  const [outcome, setOutcome] = useState<
    "approved" | "declined" | "elsewhere" | null
  >(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  useEffect(() => {
    let active = true;
    let attempt = token ? attempts.get(token) : undefined;

    if (token && !attempt) {
      const { code } = parseMagicLinkUrl({ hash: location.hash });
      attempt = {
        code,
        result: (async (): Promise<SignInResult> => {
          const verification = await verifyMagicLinkSignIn({
            client: authClient,
            token,
            code,
          });
          if (verification.status !== "verified") return verification;

          const outcome = await finishMagicLinkSignIn({
            client: authClient,
            refreshSession,
          });
          if (outcome === "signed-in") {
            markSignedIn();
            toast.success("Signed in", "Magic-link verification completed.");
          }
          return { status: outcome };
        })().catch((cause: unknown) => ({ status: "failed", error: cause })),
      };
      attempts.set(token, attempt);
    }

    // Keeps the code out of history and away from anything that reads the
    // address later. The attempt above already holds it.
    if (location.hash) {
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: location.state },
      );
    }

    const result: Promise<SignInResult> =
      attempt?.result ??
      Promise.resolve({
        status: "failed",
        error: new Error("Missing magic-link token."),
      });

    void result.then((result) => {
      if (!active) return;

      switch (result.status) {
        case "signed-in":
          navigate(getLastProtectedRoute(), { replace: true });
          return;
        case "elsewhere":
          setOutcome("elsewhere");
          return;
        case "confirmation-required":
          // Opened on another device: the link is unused, and this device
          // holds no session to collect, so it asks before anything is signed in.
          setConfirmation(result.confirmation);
          return;
        case "failed": {
          const message = token
            ? "Magic-link verification failed."
            : "Missing magic-link token.";
          setError(message);
          toast.error("Magic-link verification failed", message);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [
    authClient,
    location,
    markSignedIn,
    navigate,
    refreshSession,
    toast,
    token,
  ]);

  async function approve() {
    if (!token) return;

    setConfirming(true);
    setConfirmError("");
    const { error } = await confirmMagicLinkSignIn({
      client: authClient,
      token,
      code: attempts.get(token)?.code,
    });
    setConfirming(false);

    if (error) {
      setConfirmError(
        "The sign-in could not be approved. The link may have expired.",
      );
      return;
    }

    setOutcome("approved");
  }

  if (outcome === "elsewhere") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base px-6 text-primary">
        <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 text-center shadow-lg">
          <div className="space-y-3">
            <h1 className="text-lg font-semibold tracking-tight">
              Sign-in completed
            </h1>
            <p role="status" className="text-sm text-muted">
              The link was opened in a different browser from the one that asked
              for it. Return to that browser to continue.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (confirmation) {
    const requestedAt = new Date(confirmation.requestedAt);
    const when = Number.isNaN(requestedAt.getTime())
      ? ""
      : ` on ${requestedAt.toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        })}`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-base px-6 text-primary">
        <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 text-center shadow-lg">
          <div className="space-y-3">
            <h1 className="text-lg font-semibold tracking-tight">
              {outcome === "approved"
                ? "Sign-in approved"
                : outcome === "declined"
                  ? "Nothing was signed in"
                  : "Confirm this sign-in"}
            </h1>

            {outcome === "approved" ? (
              <p role="status" className="text-sm text-muted">
                Return to your other device to continue.
              </p>
            ) : outcome === "declined" ? (
              <p role="status" className="text-sm text-muted">
                No one was signed in. You can ignore the email.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted">
                  A sign-in to the admin console was requested from{" "}
                  {describeMagicLinkDevice(confirmation.deviceClass)}
                  {when}. Approve it only if that was you.
                </p>
                {confirmError && (
                  <p role="alert" className="text-sm text-[var(--highlight)]">
                    {confirmError}
                  </p>
                )}
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void approve()}
                    disabled={confirming}
                    className="btn btn-primary"
                  >
                    Yes, sign in that device
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutcome("declined")}
                    disabled={confirming}
                    className="btn btn-secondary"
                  >
                    No, this wasn&apos;t me
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-6 text-primary">
      <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-6 text-center shadow-lg">
        <div
          className={`mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-alt ${
            error ? "text-[var(--highlight)]" : "text-[var(--primary)]"
          }`}
        >
          {error ? (
            <ShieldAlert size={22} />
          ) : (
            <Loader2 className="animate-spin" size={22} />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-lg font-semibold tracking-tight">
            {error ? "Verification Failed" : "Finishing Sign In"}
          </h1>

          {error ? (
            <>
              <p role="alert" className="text-sm text-muted">
                {error} The link may have expired or already been used.
              </p>

              {/* Without this the screen was a dead end: the only escape was
                  editing the URL. The OAuth callback already offers a way back. */}
              <button
                type="button"
                onClick={() => navigate("/login", { replace: true })}
                className="btn btn-secondary mt-2"
              >
                Back to sign in
              </button>
            </>
          ) : (
            <p className="text-sm text-muted">
              Completing the secure sign-in request.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
