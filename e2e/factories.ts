/*
 * Copyright © 2026 Fells Code, LLC
 * Licensed under the Apache License, Version 2.0
 * See LICENSE file in the project root for full license information
 */

import type {
  ApiUser,
  AuditSink,
  AuthEvent,
  CustomClaimSource,
  LoginHook,
  LoginHookInvocation,
  WebhookDelivery,
  WebhookEndpoint,
  CredentialResponse,
  MeUser,
  OidcApplication,
  OidcResource,
  Organization,
  OrganizationMembership,
  PartialAuthEvent,
  Permission,
  PolicyDocument,
  PolicyDryRunResponse,
  PolicyVersion,
  RoleDefinition,
  Session,
  StepUpStatus,
  SystemConfig,
} from "@seamless-auth/types";

/**
 * Deterministic builders for every entity the dashboard reads.
 *
 * Fixed timestamps rather than `Date.now()`: a relative clock makes "2h ago"
 * assertions flake at bucket boundaries, and the app's own time formatting is
 * covered by unit tests. `NOW` is frozen in each test's page clock so relative
 * copy stays stable.
 */
export const NOW = new Date("2026-06-15T12:00:00.000Z");

export function isoOffset(ms: number): string {
  return new Date(NOW.getTime() + ms).toISOString();
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

let sequence = 0;

/** Stable within a test, unique across calls, so ids never collide by accident. */
function nextId(prefix: string) {
  sequence += 1;
  return `${prefix}_${sequence}`;
}

export function resetFactorySequence() {
  sequence = 0;
}

export function makeUser(overrides: Partial<ApiUser> = {}): ApiUser {
  return {
    id: nextId("user"),
    email: "ada@example.com",
    phone: "+15550000000",
    roles: ["user"],
    emailVerified: true,
    phoneVerified: true,
    verified: true,
    lastLogin: isoOffset(-2 * HOUR),
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-2 * HOUR),
    ...overrides,
  };
}

export function makeMeUser(overrides: Partial<MeUser> = {}): MeUser {
  return {
    id: "user_admin",
    email: "admin@example.com",
    phone: null,
    roles: ["admin:write"],
    lastLogin: isoOffset(-1 * HOUR),
    activeOrganizationId: null,
    ...overrides,
  };
}

export function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: nextId("session"),
    deviceName: "MacBook Pro",
    ipAddress: "203.0.113.10",
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    lastUsedAt: isoOffset(-10 * MINUTE),
    expiresAt: isoOffset(7 * DAY),
    current: false,
    ...overrides,
  };
}

export function makeSessions(count: number, overrides: Partial<Session> = {}) {
  return Array.from({ length: count }, (_, index) =>
    makeSession({
      ipAddress: `203.0.113.${index + 1}`,
      ...overrides,
    }),
  );
}

export function makeEvent(overrides: Partial<AuthEvent> = {}): AuthEvent {
  return {
    id: nextId("event"),
    user_id: "user_1",
    actor_user_id: null,
    session_id: null,
    type: "login_success",
    ip_address: "203.0.113.10",
    user_agent: "Mozilla/5.0 Chrome/124.0.0.0",
    metadata: null,
    created_at: isoOffset(-30 * MINUTE),
    updated_at: isoOffset(-30 * MINUTE),
    ...overrides,
  };
}

export function makeAnomaly(
  overrides: Partial<PartialAuthEvent> = {},
): PartialAuthEvent {
  return {
    id: nextId("anomaly"),
    user_id: "user_1",
    type: "login_failed",
    ip_address: "198.51.100.7",
    user_agent: "curl/8.4.0",
    created_at: isoOffset(-15 * MINUTE),
    ...overrides,
  };
}

export function makeCredential(
  overrides: Partial<CredentialResponse> = {},
): CredentialResponse {
  return {
    id: nextId("credential"),
    aaguid: "adce0002-35bc-c60a-648b-0b25f1f05503",
    transports: ["internal"],
    deviceType: "singleDevice",
    backedUp: false,
    backedup: false,
    counter: 4,
    friendlyName: "MacBook Touch ID",
    lastUsedAt: isoOffset(-1 * HOUR),
    platform: "macOS",
    browser: "Chrome",
    deviceInfo: "MacBook Pro",
    createdAt: isoOffset(-20 * DAY),
    ...overrides,
  };
}

export function makeOrganization(
  overrides: Partial<Organization> = {},
): Organization {
  return {
    id: nextId("org"),
    name: "Acme Corp",
    slug: "acme-corp",
    createdByUserId: "user_admin",
    metadata: null,
    createdAt: isoOffset(-90 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    memberCount: 2,
    ...overrides,
  };
}

export function makeMembership(
  overrides: Partial<OrganizationMembership> = {},
): OrganizationMembership {
  return {
    id: nextId("membership"),
    organizationId: "org_1",
    userId: "user_1",
    roles: ["member"],
    scopes: [],
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    user: {
      id: "user_1",
      email: "ada@example.com",
      phone: null,
      roles: ["user"],
    },
    ...overrides,
  };
}

// TODO(seamless-auth-types#148): the published OidcApplication carries these.
/** An application as the v0.23 API answers with it. */
export type OidcApplicationV023 = OidcApplication & {
  noticeActionOrigins: string[];
  links: string[];
  linkedFrom: string[];
};

export function makeOidcApplication(
  overrides: Partial<OidcApplicationV023> = {},
): OidcApplicationV023 {
  return {
    id: nextId("client"),
    name: "Docs Portal",
    clientType: "confidential",
    applicationType: "web",
    firstParty: false,
    tokenEndpointAuthMethod: "private_key_jwt",
    redirectUris: ["https://docs.example.com/callback"],
    postLogoutRedirectUris: [],
    grantTypes: ["authorization_code", "refresh_token"],
    deviceFlowEnabled: false,
    sessionExchangeEnabled: false,
    noticesEnabled: false,
    pkceRequired: true,
    nonceRequired: true,
    jwks: null,
    jwksUri: null,
    hasSecret: false,
    backchannelLogoutUri: null,
    accessTokenTtlSeconds: null,
    idTokenTtlSeconds: null,
    refreshTokenTtlSeconds: null,
    disabled: false,
    noticeActionOrigins: [],
    links: [],
    linkedFrom: [],
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makePermission(
  overrides: Partial<Permission> = {},
): Permission {
  return {
    id: nextId("permission"),
    name: "invoices:read",
    description: null,
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makeRoleDefinition(
  overrides: Partial<RoleDefinition> = {},
): RoleDefinition {
  return {
    name: "member",
    kind: "organization",
    description: null,
    builtIn: false,
    permissions: [],
    ...overrides,
  };
}

export function makeOidcResource(
  overrides: Partial<OidcResource> = {},
): OidcResource {
  sequence += 1;
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`,
    identifier: "https://api.example.com",
    name: "Orders API",
    scopes: ["orders:read", "orders:write"],
    accessTokenTtlSeconds: null,
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makeStepUpStatus(
  overrides: Partial<StepUpStatus> = {},
): StepUpStatus {
  return {
    fresh: true,
    method: "webauthn",
    verifiedAt: isoOffset(-1 * MINUTE),
    expiresAt: isoOffset(10 * MINUTE),
    maxAgeSeconds: 600,
    ...overrides,
  };
}

export function makeDashboardMetrics(overrides: Record<string, number> = {}) {
  return {
    totalUsers: 128,
    activeSessions: 42,
    newUsers24h: 7,
    loginSuccess24h: 900,
    loginFailed24h: 100,
    successRate24h: 0.9,
    otpUsage24h: 30,
    passkeyUsage24h: 640,
    databaseSize: 5_242_880,
    ...overrides,
  };
}

export function makeLifetimeMetrics(
  overrides: Record<string, number | string | null> = {},
) {
  return {
    countedSince: "2026-01-15T12:00:00.000Z",
    usersCreated: 1_342,
    loginSuccess: 48_210,
    loginFailed: 2_790,
    successRate: 48_210 / 51_000,
    otpUsage: 9_120,
    passkeyUsage: 36_400,
    events: 210_000,
    ...overrides,
  };
}

/** Hourly buckets ending at NOW, so the line chart always has a real shape. */
export function makeTimeseries(points = 6) {
  return {
    timeseries: Array.from({ length: points }, (_, index) => ({
      bucket: isoOffset(-(points - index) * HOUR),
      success: 40 + index * 5,
      failed: 4 + (index % 3),
    })),
  };
}

export function makeEventSummary(
  summary: { type: string; count: number }[] = [
    { type: "login_success", count: 900 },
    { type: "login_failed", count: 100 },
    { type: "passkey_registered", count: 40 },
  ],
) {
  return { summary };
}

export function makeLoginStats(
  overrides: Partial<Record<string, number>> = {},
) {
  return { success: 900, failed: 100, successRate: 0.9, ...overrides };
}

export function makeFunnelMetrics() {
  return {
    timeToRegistration: { count: 412, medianSeconds: 84.2, p90Seconds: 260.5 },
    timeToLogin: { count: 3188, medianSeconds: 6.4, p90Seconds: 41 },
    passkeyAdoption: { users: 512, withPasskey: 301, rate: 0.588 },
    timeToFirstPasskey: { count: 301, medianSeconds: 118, p90Seconds: 86400 },
  };
}

export function makeSignInMetrics() {
  return {
    deploymentId: "gen-42",
    attempts: { started: 412, delivered: 130, presented: 388, completed: 371 },
    signIns: { success: 371, failed: 21, successRate: 371 / 392 },
    breakdown: [
      {
        method: "passkey",
        deviceClass: "ios",
        mailProvider: "gmail",
        owner: false,
        success: 202,
        failed: 4,
      },
      {
        method: "magic_link",
        deviceClass: "windows",
        mailProvider: "other",
        owner: true,
        success: 169,
        failed: 17,
      },
    ],
  };
}

export function makeSystemConfig(
  overrides: Partial<SystemConfig> = {},
): SystemConfig {
  return {
    app_name: "Seamless Auth",
    default_roles: ["user"],
    available_roles: ["user", "admin:read", "admin:write"],
    login_methods: ["passkey", "magic_link", "email_otp"],
    passkey_login_fallback_enabled: true,
    oauth_providers: [],
    lockout_policy: {
      enabled: true,
      maxFailures: 10,
      windowSeconds: 900,
      lockoutSeconds: 900,
    },
    authenticator_policy: {
      attachment: "any",
      userVerification: "required",
      attestation: "none",
      requireKnownAuthenticator: false,
      syncedPasskeys: "allow",
      aaguidAllowList: [],
      aaguidDenyList: [],
    },
    recovery_codes: { enabled: true, requireAtEnrollment: false },
    account_recovery: { enabled: false, delay: "24h" },
    access_token_ttl: "15m",
    refresh_token_ttl: "30d",
    rate_limit: 100,
    delay_after: 10,
    rpid: "localhost",
    origins: ["http://localhost:4287"],
    oidc_provider_enabled: false,
    oidc_issuer: null,
    oidc_cli_client_id: null,
    allow_client_secrets: false,
    third_party_clients_enabled: false,
    hosted_ui: null,
    ...overrides,
  } as SystemConfig;
}

export function makePolicy(
  overrides: Partial<PolicyDocument> = {},
): PolicyDocument {
  const config = makeSystemConfig();

  return {
    login_methods: config.login_methods,
    passkey_login_fallback_enabled: config.passkey_login_fallback_enabled,
    phishing_resistant_only: false,
    prompt_passkey_enrollment: false,
    authenticator_policy: config.authenticator_policy,
    lockout_policy: config.lockout_policy,
    recovery_codes: config.recovery_codes,
    account_recovery: config.account_recovery,
    ...overrides,
  };
}

export function makePolicyVersion(
  overrides: Partial<PolicyVersion> = {},
): PolicyVersion {
  return {
    version: 1,
    policy: makePolicy(),
    source: "bootstrap",
    publishedAt: isoOffset(-30 * DAY),
    publishedBy: null,
    ...overrides,
  };
}

export function makePolicyDryRun(
  overrides: Partial<PolicyDryRunResponse> = {},
): PolicyDryRunResponse {
  return {
    window: { from: isoOffset(-7 * DAY), to: isoOffset(0) },
    signInsEvaluated: 0,
    usersEvaluated: 0,
    wouldFail: [],
    usersLockedOut: 0,
    breakGlassAccounts: 0,
    capped: false,
    ...overrides,
  };
}

export function makeCoverageReport() {
  return {
    period: { from: "2026-07-01", to: "2026-09-28" },
    generatedAt: "2026-09-28T12:00:00.000Z",
    organizationId: null,
    bucket: "month",
    policy: {
      phishingResistantOnly: false,
      loginMethods: ["passkey", "magic_link"],
      passkeyFallbackEnabled: true,
      authenticator: {
        attestation: "none",
        userVerification: "required",
        attachment: "any",
        syncedPasskeys: "allow",
        requireKnownAuthenticator: false,
        aaguidAllowList: [],
        aaguidDenyList: [],
      },
    },
    coverage: { users: 40, passkeyUsers: 30, percent: 75 },
    byOrganization: [
      {
        organizationId: "org_1",
        name: "Clerk's Office",
        users: 40,
        passkeyUsers: 30,
        percent: 75,
      },
    ],
    trend: [
      {
        start: "2026-09-01",
        end: "2026-09-28",
        users: 40,
        passkeyUsers: 28,
        percent: 70,
      },
    ],
    authenticatorMix: [
      {
        aaguid: "fbfc3007-154e-4ecc-8c0b-6e020557d7bd",
        name: "iCloud Keychain",
        credentials: 30,
        users: 30,
        backupEligible: 30,
        backedUp: 30,
      },
    ],
    signInMix: {
      total: 100,
      phishingResistant: 64,
      percent: 64,
      methods: [
        { method: "passkey", phishingResistant: true, signIns: 64, users: 25 },
        {
          method: "magic_link",
          phishingResistant: false,
          signIns: 36,
          users: 12,
        },
      ],
    },
  };
}

function nextUuid() {
  sequence += 1;
  return `00000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
}

export function makeWebhookEndpoint(
  overrides: Partial<WebhookEndpoint> = {},
): WebhookEndpoint {
  return {
    id: nextUuid(),
    url: "https://hooks.example.com/seamless",
    description: null,
    eventTypes: ["user.created"],
    enabled: true,
    disabledReason: null,
    version: 1,
    previousSecretExpiresAt: null,
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makeWebhookDelivery(
  overrides: Partial<WebhookDelivery> = {},
): WebhookDelivery {
  return {
    id: nextUuid(),
    endpointId: "endpoint",
    eventType: "user.created",
    status: "succeeded",
    attempts: 1,
    nextAttemptAt: null,
    lastAttemptAt: isoOffset(-1 * HOUR),
    lastStatusCode: 200,
    lastFailure: null,
    createdAt: isoOffset(-1 * HOUR),
    ...overrides,
  };
}

export function makeLoginHook(overrides: Partial<LoginHook> = {}): LoginHook {
  return {
    trigger: "post_login",
    url: "https://hooks.example.com/sign-in",
    timeoutMs: 2000,
    failureMode: "closed",
    enabled: true,
    previousSecretExpiresAt: null,
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makeLoginHookInvocation(
  overrides: Partial<LoginHookInvocation> = {},
): LoginHookInvocation {
  return {
    id: nextUuid(),
    trigger: "post_login",
    userId: "user_1",
    outcome: "allowed",
    failure: null,
    statusCode: 200,
    durationMs: 120,
    createdAt: isoOffset(-1 * HOUR),
    ...overrides,
  };
}

export function makeCustomClaimSource(
  overrides: Partial<CustomClaimSource> = {},
): CustomClaimSource {
  return {
    sourceKind: "instance_role",
    sourceName: "admin",
    claims: { tier: "gold" },
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}

export function makeAuditSink(overrides: Partial<AuditSink> = {}): AuditSink {
  return {
    id: nextUuid(),
    name: "Datadog",
    enabled: true,
    settings: {
      kind: "otlp",
      endpoint: "https://otel.example.com",
      headersFromEnv: { "DD-API-KEY": "DD_AUDIT_SINK_SECRET" },
      serviceName: "seamless-auth",
    },
    status: {
      cursorSeq: 120,
      lagEvents: 0,
      lastDeliveredAt: isoOffset(-5 * MINUTE),
      lastFailure: null,
      lastFailureAt: null,
    },
    createdAt: isoOffset(-30 * DAY),
    updatedAt: isoOffset(-1 * DAY),
    ...overrides,
  };
}
