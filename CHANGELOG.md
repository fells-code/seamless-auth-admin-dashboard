# seamless-auth-admin-dashboard

## 0.16.1

### Patch Changes

- eaafaef: Bring back hover and focus styles across the dashboard. Navigation links, tabs,
  filter chips, row actions, text links, and the "Skip to main content" link now
  respond when hovered or focused. These styles were written but never reached the
  built CSS.

  The active navigation link and the top bar also get back their intended tinted
  backgrounds, which were missing for the same reason.

- c2a2e84: The pinned Actions column no longer overlaps the column filters or lets cell text show through when a table is wider than the window.
- 8aff460: Show the row highlight in tables. Rows now change color when hovered or
  selected. The colors were already defined, but the base row background always
  overrode them.

## 0.16.0

### Minor Changes

- 867a167: Filter and sort every user and session, not only the rows on screen. Users has column filters for role, verification and last sign-in, including "Signed in now" for users with a live session, and keeps them in the URL. The Sessions search and activity filters now cover every live session. Both need an auth API that answers with `appliedFilters`; against an older one the controls are hidden and the page says why. Users, Sessions, Events, Organizations and Enrollment let you choose 10, 25, 50 or 100 rows per page, remembered per table, and Users and Events start at 25. Paging deep into Events with several types selected no longer fails.

### Patch Changes

- 28aa509: Update `es-toolkit`, which the charts bundle through recharts, to 1.54.0 for GHSA-mc5p-3gj7-h877.

## 0.15.0

### Minor Changes

- 2c1db22: Overview shows lifetime totals: users created, successful sign-ins with the attempt count and success rate, passkey sign-ins, OTP codes sent, and audit events, with the date counting started. The figures come from the auth API's `GET /internal/metrics/lifetime` and do not follow the range selector. Against an API without that route the section is hidden.

### Patch Changes

- 6f94b60: Confirm magic links with the code from the link, for auth API 0.24. The verify screen reads `code` from the link's fragment, takes it out of the address bar, and confirms at once when the API reports the link was opened on the device that asked for it. Approving a link opened on another device sends the code too. Each link is verified once, even when the screen mounts twice. Older APIs ignore the code and keep working. Depends on `@seamless-auth/react` 0.21.0 and `@seamless-auth/client` 0.11.0.
- f9c0883: Depends on `@seamless-auth/types` 0.41.0.

## 0.14.0

### Minor Changes

- c467ece: Add Login hooks, Custom claims and Audit streaming pages. Login hooks: one per trigger with URL, timeout and failure mode explained, a signing secret shown once and rotation, a test call, and the invocation log; the page says break-glass and recovery sessions never call a hook. Custom claims: a JSON set per instance role, organization role or OpenID Provider client, with the reserved names and the shared per-token budget from the API, checked before step-up, the field the API refused, the order sources apply in, and which role wins when two roles of one kind set the same claim. Audit streaming: OTLP and syslog sinks (syslog needs auth server v0.23.1, and the form says so) whose credentials are env var names only, a test record, each sink's lag, last delivery and last failure, and a note that a turned-off sink still holds audit retention until it is deleted. Webhooks, Login hooks and Audit streaming sit in an Integrations group in the sidebar. The new audit events have categories and labels in the Events view, and `@seamless-auth/types` moves to 0.40. A call that never went out because the destination's settings cannot be used, such as an unset `_AUDIT_SINK_SECRET` env var, is reported as such.
- c467ece: Add a Webhooks page. Create, edit, turn off and on, and delete endpoints for the v0.23 webhook event types, with the reason the API turned one off. Rotate a signing secret, shown once, with the old one signing beside it for 24 hours. Send a test event and see the status code or failure reason. The delivery log shows status, attempts, last status code and failure and the event body, with a dead letter view, cursor paging and redeliver. Every write asks for step-up first, and an API older than v0.23 gets an upgrade message.

## 0.13.0

### Minor Changes

- d5278b4: Show and manage application links on the Applications page. A confidential application lists the public applications it acts for, and a public application lists the confidential ones acting for it. Admins with write access add and remove links after step-up, choosing only public applications of the same party, and a link the API refuses shows its reason. Read-only admins see the links without the controls, and an API older than v0.23 gets an upgrade message instead of retries.
- d5278b4: Turn session exchange on or off for an application on the Applications page, so a native admin tool such as the Seamless CLI can sign in through the OpenID Provider. The setting is offered only to a first-party public client with a loopback or private-use redirect URI, the rule the API applies, and turning it off asks for confirmation because it signs out every session the application exchanged for. Applications also take notice action origins, the bare `https` origins an account notice's action link may point to, checked as the API checks them before step-up. Against an API older than v0.23 neither setting is sent, and the form says they need the upgrade.
- d5278b4: Name the application the Seamless CLI signs in with (`oidc_cli_client_id`) under OpenID Provider on the System page. The API advertises it while the provider is on, so the CLI can offer provider sign-in, and it refuses an application without session exchange turned on. An API older than v0.23 gets a note instead of the field.
- f2d95b1: Add a Roles page to manage the permission catalogue, the organization role catalogue, and what each instance and organization role grants. Every write asks for step-up, read-only admins see the model without the controls, and a refused delete or mapping names what stood in the way. The page states that a change reaches a user with their next access token, and that an instance `admin` and an organization `admin` never share a grant. Against an API older than v0.23 it says the API needs upgrading instead of retrying an error.

  Organization member roles are now picked from the organization role catalogue. A legacy role a member already holds stays visible and is kept, and a refused grant names the roles. The audit events for permissions, roles, members and session exchange have categories and labels in the Events view. `@seamless-auth/types` moves to 0.38.

### Patch Changes

- 89389ee: Overview no longer shows zeros for a custom range the API refuses. A range longer than the API's 366 day maximum is caught before it is sent, and the page says how long the range is and what the limit is. A range the API rejects anyway is reported as an error, with the range picker still in place to fix it. The fixed 24 hour copy now appears only when the API answers without range support, not while a request is pending or has failed. Queries no longer retry a 400 or 422, which fails the same way every time.
- d5278b4: Give the session exchange, back-channel logout and application link audit events readable names in the Events view. The OpenID Provider filter now also finds the link events, which the published event types do not list yet.

## 0.12.0

### Minor Changes

- 9f12e4b: The application page shows whether an application requires PKCE and the nonce, and the edit dialog changes them on a confidential client. The nonce setting appears only once PKCE is off, and turning PKCE back on restores the nonce requirement, matching the API's rules. An application with both off relies only on `state` and client authentication against authorization code injection, so it is marked in the list and warned about on its page and in the dialog. Saving goes through step-up like every application write. Pins `@seamless-auth/types` 0.34.0.
- d98f302: Add a Hosted Page Branding section to System Configuration for the OpenID Provider's hosted sign-in and consent pages. Admins can set a brand name, an https logo URL (with a small preview), the six page colors as a color picker plus hex value, and a system font stack, and see a live preview of both pages. Values are checked against the API's schema before saving, and WCAG 2.2 AA contrast warnings (4.5:1 for text, 3:1 for the primary color on the card) are shown without blocking the save. Saving asks for step-up and replaces the whole branding object, and Reset to Defaults clears it. Needs `@seamless-auth/types` 0.34.0.
- 9db26b7: Add OAuth providers from their issuer. The provider form gains a "Discover from issuer" option: enter the issuer URL and leave the authorization, token, and user info URLs blank to have the API read them from the issuer's `/.well-known/openid-configuration` when the provider is used, or fill any of them to override the discovered value. Providers with an issuer get a Refresh discovery action (step-up required) that re-reads the discovery document and shows the endpoints sign-in will use, or the reason the document was refused. The `oidc_account_notice_sent` and `oidc_account_notice_failed` events are labelled and grouped under OpenID Provider, and other OIDC event names now read "OIDC". Needs `@seamless-auth/types` 0.34.0 and an adapter in front of Seamless Auth API 0.21.0 or later for the discovery route.
- caa2786: Add Applications and Resources pages for the OpenID Provider. Admins can register public and confidential clients, see redirect URIs checked as they type them (https, loopback and private-use schemes), rotate a client secret that is shown once, register a public key set or JWKS URI, define resources and their scopes, and choose which resources and scopes each application may use. Shared-secret clients are marked as weaker, every write asks for step-up first, and read-only admins see no write controls. Auth events from the OpenID Provider get their own category. Needs `@seamless-auth/types` 0.34.0 and an adapter that serves the `/admin/applications` and `/admin/resources` routes.
- 873b975: Add an OpenID Provider section to System Configuration that shows and edits `oidc_provider_enabled`, `oidc_issuer`, `allow_client_secrets`, and `third_party_clients_enabled`. They save with the rest of the page through `PATCH /system-config/admin` after step-up. A cleared issuer is sent as `null`, and an issuer that is not a URL is refused before saving. When the API refuses the change, for example enabling the provider before the issuer is set or while its host is outside the relying-party ID, the problems it lists in `details` are now shown after its reason, here and on every other refusal that carries them. Needs `@seamless-auth/types` 0.34.0 and Seamless Auth API 0.21.0 or later.

### Patch Changes

- 25d96b2: Depend on `@seamless-auth/types` `^0.34.0`, the stable release, instead of the 0.34.0 prerelease.

## 0.11.0

### Minor Changes

- 1d18cf3: Support the v0.20 Seamless Auth API.

  - New Sign-in Policy page (`/policy`): compare the draft with the published policy, edit, save and discard the draft, dry run it over the last 1 to 30 days, publish it, and review version history and roll back. Publish and rollback step up first, and a publish that loses to another version reloads and says so.
  - System Configuration links to the Sign-in Policy page, says that saving a sign-in setting records a new policy version, and warns when a staged draft would be left behind.
  - Every admin write steps up first, including organization create and update and saving your own profile. A `403 step_up_required` answer opens the step-up prompt and retries the write once, instead of reporting a permission error.
  - Recovery, account recovery, break-glass, policy and step-up audit events have readable labels and their own event categories. Break-glass sign-ins and enrollments are shown as high severity.
  - Requires `@seamless-auth/types` 0.31.0 or later.

### Patch Changes

- bf219d9: Update `@seamless-auth/react` to 0.19.0.
- 97fa238: The Sign-in Policy dry run shows its account limit notice from the API's `capped` flag. Against an older API that does not send `capped`, the page still infers the limit from the account counts. Requires `@seamless-auth/types` 0.33.0 or later.

## 0.10.1

### Patch Changes

- 92a8555: OAuth sign-in to the dashboard sends the state binding that `seamless-auth-api` 0.19.2 requires on `/oauth/:providerId/callback`. The binding returned by `/oauth/:providerId/start` is kept in `sessionStorage` with its state and sent with the matching callback. Without it, signing in with an OAuth provider against API 0.19.2 failed with "We could not complete sign-in". Also moves to `@seamless-auth/react` 0.18.1 and `@seamless-auth/types` 0.29.0.

## 0.10.0

### Minor Changes

- 9f7848f: The console's magic link page handles the auth server's confirmation step (seamless-auth-api 0.19.0). When an admin opens a sign-in link on a different device from the one that requested it, the page shows which kind of device asked and when, and offers "Yes, sign in that device" or "No, this wasn't me", instead of a verification error. Approving signs the requesting device in and tells the admin to return to it. The console moves to `@seamless-auth/react` 0.17, which provides `confirmMagicLink`.

### Patch Changes

- 3819f02: The same-origin console build (`build:console`) no longer requests `/config.js`. Only the standalone build, whose container writes that file, loads it. Served under `/console` by the auth API or an adapter, the console made a request that 404'd on every load, and a host app that served its own `/config.js` would have had it run inside the console.

## 0.9.1

### Patch Changes

- e48b9f8: Depend on `@seamless-auth/react` `^0.15.1` (was `^0.13.0`), and explain the two OAuth sign-in failures it reports: a provider ID token that could not be verified, and a provider the organization has retired. The README quick start now runs the current `v0.8.0` image instead of `v0.2.0` (#284).

## 0.9.0

### Minor Changes

- 4453037: Surface the auth API's assessment and audit features.

  - A new Coverage page at `/coverage` shows the authentication coverage report (fells-code/seamless-auth-api#178). It covers users holding a phishing-resistant credential overall and by organization, a trend by month or week, the authenticator mix, the sign-in mix, and the login policy the deployment enforces. "Download CSV" saves the API's own CSV for pasting into an assessment.
  - The Security page gains an Audit Trail panel. "Verify integrity" runs the hash chain check on demand (fells-code/seamless-auth-api#174) and shows the chain head to record elsewhere, or where the trail breaks. "Export events" downloads a period as NDJSON after a fresh step-up (fells-code/seamless-auth-api#173).
  - The System page gains a "Phishing-resistant only" setting (fells-code/seamless-auth-api#177). Turning it on asks for confirmation, because users without a passkey can no longer sign in. While it is on, the login method list and passkey fallback are shown as overridden. The save confirmation is now titled "Confirm sign-in changes".

  Requires `@seamless-auth/types` 0.27.0, an auth API that serves these routes, and a `@seamless-auth/server` adapter that passes them through, including its raw mode for the downloads (fells-code/seamless-auth-server#191).

- 2804f10: - Overview's headline tiles and Security's suspicious-activity feed now follow the range selector, which finishes #148 (fells-code/seamless-auth-api#132). Each tile names the window it shows. Against an API that predates ranges, the tiles keep their fixed 24-hour figures and their "fixed window" labels, so a tile never claims to follow the selector while showing something else. The Sessions tile's hint now says "Currently active sessions", which is what it always counted.
  - Overview shows a warning while store review accounts are enabled. It lists the addresses, how often the fixed code was used to sign in in the last 30 days, and any wrong codes entered, and says to clear `REVIEW_ACCOUNT_EMAILS` once review is over (fells-code/seamless-auth-api#331). It shows nothing against an API or adapter without the route.

  Requires `@seamless-auth/types` 0.28.0, an auth API with both changes, and a `@seamless-auth/server` that forwards the range and passes the review accounts route through (fells-code/seamless-auth-server#194).

### Patch Changes

- ba8bc94: Support Node 22 and newer. The `engines` field now requires `>=22` instead of `>=24 <25`, and CI runs the unit test job on Node 22, 24, and the latest release (fells-code/seamless-auth-api#339).

## 0.8.0

### Minor Changes

- 11f91a9: Add a Passkey enrollment view at `/enrollment` (fells-code/seamless-auth-api#338). It shows how many users have no passkey, one authenticator, or two or more, with coverage across the deployment, and lists users filtered by organization, enrollment status, imported users, and email. Admins with write access can invite selected users, or every member of an organization who has not enrolled, to sign in and add a passkey. The System page gains a "Prompt for passkey enrollment" setting. Requires a Seamless Auth API that serves `GET /admin/enrollment` and `POST /admin/enrollment/invites`.
- 1aef8a1: Relicense from AGPL-3.0-only to the Apache License, Version 2.0 (fells-code/seamless-auth-api#335). The `LICENSE` file, the `license` field and the license header in source files now say Apache-2.0.

### Patch Changes

- ac7a85a: Update runtime and tooling dependencies, including `@seamless-auth/react` 0.13, React 19.3, and Vitest 5, and resolve all `npm audit` findings.

## 0.7.0

### Minor Changes

- 7dd6be5: Show the passwordless funnel on the Overview screen.

  A new section between the deployment tiles and the charts reads
  `GET /internal/metrics/funnel` and renders four figures for the selected range: time to
  registration, time to login, passkey adoption, and time to first passkey. Each is a
  median, with the p90 and the number of readings it was computed over beneath it, so a
  median of three registrations is not mistaken for one of three thousand. When there was
  nothing to measure the tile says so rather than rendering a null as `0.0s` or an empty
  cohort as `0%`.

  The section follows the range selector and the refresh control like the charts do, and
  a failed funnel query is reported in place without taking the rest of the screen down.
  The Operator Focus card that counts passkey sign-ins in the last 24 hours is retitled
  from "Passkey adoption" to "Passkey sign-ins", since adoption now has its own figure.

  Needs a Seamless Auth API that serves the funnel endpoint and a server adapter that
  passes it through.

- 78f02f4: Show sign-in outcomes on the Overview screen.

  A "Sign-in Outcomes" section sits under the passwordless funnel and reads
  `GET /internal/metrics/sign-ins` (fells-code/seamless-auth-api#306) for the selected range: the
  success rate with the counts behind it, how many attempts started, how many gave up before
  presenting a factor, and how many presented one and never got in. Beneath those, three
  breakdowns (by method, by device, by mail provider) each list the success rate and the count
  per value, busiest first.

  The API counts per attempt rather than per event, so a code mistyped and then entered
  correctly is one success, and the section says so. A row whose device class or mail provider
  is unknown (written before the columns existed, or with no known subject) is listed as
  "Unknown" rather than dropped, since it still holds attempts. When no factor was presented in
  the range the section says that instead of rendering a 0% rate.

  The section follows the range selector and the refresh control, and answers "Sign-in metrics
  unavailable" in place against a deployment that does not serve the route, with the rest of the
  screen unaffected. Depends on the adapter passthrough in fells-code/seamless-auth-server#161.

### Patch Changes

- 984893f: Stop telling operators that blocking synced passkeys is the shipped default.

  The Authenticator Policy section said so in the banner shown when the policy is
  `block`, labelled that option as the default, and fell back to `block` for a
  deployment that had not yet persisted the policy. All three were written against
  `@seamless-auth/types` 0.18.0, which did default to `block`. The API reversed that
  in 0.19.0 and seeds `syncedPasskeys: "allow"`, so a stock install accepts iCloud
  Keychain and Google Password Manager credentials, and an operator who wanted them
  refused could read the page as saying the work was already done.

  The banner no longer claims a default, `Allow` is labelled as the default, and the
  fallback policy matches the API seed. The `@seamless-auth/types` floor is raised to
  0.20.0 so the schema default and the API agree, which removes the underlying cause.
  The v0.6.0 entry below that describes the default as `block` was accurate for 0.18.0
  and is superseded by this note.

## 0.6.0

### Minor Changes

- 37e229a: Remove organizations, and page and search the list on the server.

  The Organizations screen fetched the whole list with no window and filtered the
  returned rows in memory, so a deployment with more organizations than the
  endpoint returned had no way to reach the rest, and the search box could not
  find an organization that had not already been loaded. There was also no way to
  delete an organization, only to rename it.

  The list now sends `limit`, `offset` and `search` to the API and pages through
  the result with the table's own pager. `total` comes from the server and counts
  every match rather than the rows on screen, so the range in the footer describes
  the whole result set. Typing in the search box is debounced and returns to the
  first page, since a new term describes a different set of matches and the old
  page number would strand the caller on an empty screen.

  A Remove action sits alongside Manage for admins who can write. It asks for
  confirmation naming how many memberships go with the organization, and that the
  member accounts themselves are not deleted, then requires step-up verification
  like the other destructive actions on the dashboard. Deleting the last row on a
  page steps back to the previous one rather than leaving the view past the end of
  the results.

  Requires an auth API that serves `DELETE /admin/organizations/:organizationId`
  and accepts the list query parameters, and an adapter that passes the delete
  through.

- 082c81a: Add a time range to the Overview and Security screens.

  Only the events feed offered a date range, so an operator investigating outside
  the default window could not narrow or shift the period on the screens that
  lead the investigation. Overview's activity chart and event distribution, and
  Security's login statistics, now follow a range control, and the selection is
  carried in the URL so a narrowed view is linkable and survives a reload.

  The range model is shared with the events feed rather than reimplemented: the
  control is extracted from `EventFilters` and both use it. The activity chart
  switches to daily buckets for windows wider than two days, so a week is not 168
  hourly points.

  Two endpoints, `/internal/metrics/dashboard` and `/internal/security/anomalies`,
  take no date range, so the figures they feed are labelled as fixed-window rather
  than appearing to respond to the picker.

- 3d467e7: Add an Authenticator Policy section to System Configuration.

  `authenticator_policy` had no control on the page, and a change upstream made
  that gap operationally significant: `syncedPasskeys` now defaults to `block`,
  which refuses any backup-eligible credential at registration. On a default
  deployment that is most consumer passkeys, including iCloud Keychain and Google
  Password Manager. Allowing them meant a raw PATCH or an env change and a
  restart, neither discoverable from the console.

  All seven fields are now editable, and two behaviours that were previously
  documented only upstream are stated in the UI: the allow list, the deny list,
  and the known-authenticator requirement are inert unless attestation is
  `direct`, and changing attestation needs an API restart. Blocking synced
  passkeys and changing attestation both confirm before saving, alongside the
  existing relying-party and origin warnings.

### Patch Changes

- 7459428: Show the credential friendly name on the user detail and profile screens.

  Both credential tables rendered only the device type, so a user with several
  passkeys registered from the same machine showed identical rows and neither an
  operator investigating an account nor the account holder could tell which
  credential was which. The Device column on both screens now leads with the
  friendly name the user set, with the device type beneath it, and falls back to
  the device type alone when no name has been set.

  The presentation lives in a shared `CredentialDevice` component rather than
  being written once per screen, since the two tables had already drifted apart
  in which columns they carry.

- 5a322b6: Give the detail tab strip real tab semantics.

  `Tabs` rendered plain buttons, so assistive technology had no notion that the
  group was a tab strip, which one was selected, or which region each controlled.
  A screen reader user reached five unrelated buttons, and the arrow keys that the
  ARIA tabs pattern expects did nothing.

  The strip is now a `tablist` of `tab` elements carrying `aria-selected` and
  `aria-controls`. Focus follows the standard roving tabindex, so the strip is a
  single tab stop and Left, Right, Home, and End move between tabs with wrap
  around at both ends. On the user detail screen, the panel below the strip is a
  `tabpanel` labelled by the active tab.

  Tab and panel ids come from a shared helper in `src/lib/tabIds.ts` so the two
  sides cannot drift apart.

- b705858: Page the Sessions screen through the server instead of showing a capped first
  page as the whole deployment.

  `GET /admin/sessions` applies a limit of 50 when none is sent, and the screen
  called it bare, so every figure and row described at most the first 50 sessions
  and the rest were unreachable. `useSessions` now takes a window, the table pages
  through `total`, and the header reports the deployment total.

  The endpoint accepts no search or filter parameter, so the search box and the
  activity filter narrow the loaded page. Both are now labelled as page-scoped,
  along with every count derived from them, and a search that matches nothing on
  the page says so rather than reading as an address that does not exist. The CSV
  export covers the loaded page and names the rows it wrote.

- 32355dc: Add a Playwright end-to-end harness.

  The unit suite covers components, hooks, and helpers in isolation. It does not
  exercise the built app in a real browser across routing, guarded navigation,
  network calls to `/auth/*`, WebAuthn, and multi-step operator workflows. This
  adds the layer that does.

  Runs are deterministic and need no live API: the built SPA is served by
  `vite preview`, every `/auth/*` call is intercepted, and the app is pointed at
  the mock through the same runtime `config.js` injection the container uses. A
  call with no mock registered answers 501 and fails the test, so a newly added
  request cannot pass as an empty screen. Personas cover unauthenticated,
  read-only admin, and write admin, and a CDP virtual authenticator makes passkey
  sign-in and step-up run headless.

## 0.5.0

### Minor Changes

- c80f182: Show who performed an administrative action in the events table.

  The API now records the acting administrator separately from the subject of an
  action. An administrative event names two people, and showing only the subject
  reads as though they did it to themselves, so the User column now shows the
  target with the administrator beneath it, each linking to their own detail page.

  Administrative events are also labelled as such rather than as ordinary
  user-linked events.

  Also upgrades `@seamless-auth/types` to 0.10.0.

- eb6526a: Collect identity proofing before preparing a device replacement.

  The API now refuses this recovery unless it records how the operator established
  who they were talking to, so the button opens a form rather than a plain
  confirmation. It asks how identity was confirmed, for a reference to the
  evidence, and for an approver when the operator takes the remote exception
  rather than proofing in person.

  Also upgrades `@seamless-auth/types` from 0.4.0 to 0.9.0.

## 0.4.0

### Minor Changes

- 951e402: Add safeguards and inline validation to the system configuration screen.

  OAuth providers gain an explicit Edit action that loads the stored record into
  the form and sends only the fields that actually changed. Previously the only
  way to change a provider was to retype its ID into the add form, which
  submitted the whole template and blanked out the URLs and reset the JSON paths
  and just-in-time signup. Just-in-time signup is now a form control rather than
  a hidden template default, so turning it off sticks.

  Provider submissions are validated before they leave the browser: the
  authorization, token, and user-info URLs are required and must be absolute
  URLs, the provider ID must be kebab-case, and errors render against the field
  that caused them. The provider list shows an explicit Enabled or Disabled
  badge, and its redirect summary counts the single redirect URI as well as the
  allowlist instead of describing a provider configured with only the former as
  falling back to the origin.

  Numeric fields no longer coerce a cleared field to 0, which previously allowed
  a rate limit or lockout threshold of 0. Changing the relying-party ID or the
  allowed origins now warns about the consequences before saving, and the last
  allowed origin cannot be removed. Discarding a dirty draft asks first. For a
  read-only administrator every input is disabled rather than silently ignoring
  what is typed into it, and role toggles expose their pressed state to
  assistive technology.

- a505250: Correct the monitoring screens' figures and let operators refresh and export
  them.

  The Overview failure rate shows a neutral no-data state when there were no
  authentication attempts in the window, instead of deriving 100% from an absent
  success rate and pairing it with "Elevated enough to merit review" on the
  landing screen.

  Expired sessions are excluded from the active session count and reported
  separately. Microsoft Edge sessions are labelled Edge: Edge and most
  Chromium-based user agents also contain "Chrome", which was matched first.

  The Security screen derives its headline count and its supporting figures from
  the same rows, and discloses when the feed returned fewer records than it
  reported, rather than letting the two halves of the screen disagree silently. A
  flagged signal's user identifier links through to that account, matching the
  events table.

  Overview, Sessions, and Security have a manual refresh control, revalidate on
  an interval and on window focus, and their relative times advance while the
  screen stays open. The session and suspicious-activity tables can be exported
  as CSV.

- 2934047: Give step-up a route through for admins with no passkey.

  An account with no passkey cannot satisfy a WebAuthn ceremony: the API answers
  the start call with an empty credential list, so the browser prompt has nothing
  to assert and the action failed with a generic "Step-up verification failed"
  and no way forward. This is routine with OAuth, where an admin may never have
  enrolled a passkey.

  The guard now checks for a usable factor before launching a ceremony that
  cannot succeed, offers a TOTP code prompt where an authenticator is enrolled,
  and names the requirement and the remedy when the account has neither. Using
  the WebAuthn detail the SDK now surfaces, a dismissed prompt is reported as a
  cancellation rather than a failure, and an origin or relying-party mismatch
  says so instead of being indistinguishable from everything else.

- 5967dbc: Handle render errors, expired sessions, and unknown URLs at the app level.

  A render error anywhere in a routed screen used to unmount the whole
  application, leaving an empty page with no message and no way back other than a
  manual reload. The routed area is now wrapped in an error boundary that renders
  a recoverable state, and the boundary clears itself on navigation so a broken
  screen does not pin the console.

  A 401 is now handled once rather than by every panel independently. `apiFetch`
  throws an `ApiError` carrying the status and publishes an expiry signal that a
  single handler acts on: it reconciles the SDK session, clears cached queries,
  records where the operator was, and returns them to sign-in. Repeat 401s from
  concurrent requests collapse into one redirect, and expired queries are no
  longer retried.

  An unrecognised URL renders a not-found screen naming the address that was
  requested, instead of silently replacing history with a redirect to the
  dashboard.

- d8411be: Warn before leaving the system configuration screen with unsaved changes.

  The screen stages every edit into a single draft behind one Save action, so
  navigating away, using the browser back button, or refreshing silently
  discarded all of them. The sticky bar reported unsaved changes but did nothing
  to protect them.

  Leaving now prompts first. Reloads and tab closes are covered by a
  `beforeunload` handler, and in-app navigation and the back button by the
  router's blocker, since neither mechanism sees the other's cases.

  The router moves from `BrowserRouter` to `createBrowserRouter`, because the
  blocker is only available on a data router. The route table, the basename, and
  every guard are unchanged; providers that need to sit inside the router moved
  into a root route element.

- 4221ad0: Let the events screen combine event types, and stop it reporting figures it
  does not have yet.

  Selecting an event type now adds to the selection rather than replacing it, so
  sign-in and security events can be viewed together. The query layer and the URL
  format already accepted several types; only the interface prevented it. "All"
  stays exclusive, and each toggle exposes its pressed state.

  The active filter count treats any non-default time range as one filter.
  Choosing a relative range such as the last 7 days previously reported zero
  active filters while a custom range counted as two.

  A custom range with the start after the end is reported inline instead of
  producing an empty table with only the generic no-results message, and the
  range inputs now say which timezone they are interpreted in.

  The summary tiles and headline figures are held behind the same loading state
  as the table. They previously rendered zeros and placeholders before the
  request resolved, so the screen briefly reported no matched events and no
  suspicious signals, which on a security surface reads as an all-clear.

- f9cac31: Upgrade `@seamless-auth/react` from 0.5.0 to 0.7.0 and adopt the OAuth error
  codes it now surfaces.

  0.6.0 dropped `RegisterInput.bootstrapToken` along with the admin bootstrap
  invite flow, which the dashboard never set. 0.7.0 realigned the SDK's types with
  `@seamless-auth/types`, which the dashboard already depends on directly, so the
  two now agree on `Credential`, `User`, and `Organization` rather than each
  carrying a copy.

  The OAuth callback screen previously reported every failure as "We could not
  complete sign-in", including the three the operator can actually act on. It now
  reads the API's machine-readable code with `getOAuthErrorCode()` and names the
  cause: no email address returned, an email the provider has not verified, or a
  missing account identifier. An unrecognized code keeps the generic message.

- ac3002d: Require a name when editing an organization, and make memberships editable.

  The organization edit form submitted the name without checking it was
  non-empty, so clearing the field and saving wrote an empty name and left the
  organization unidentifiable in every list. The create form already guarded
  this; the edit form now matches and reports the problem inline.

  Member roles are chosen from the roles the instance defines rather than typed
  as free-form comma-separated text, which silently accepted typos. An existing
  membership can now be edited in place, so changing someone's role no longer
  means removing and re-adding them and discarding their membership history. The
  organization list has a search field.

- 759ce32: Fix the sign-in and auth recovery paths so failures explain themselves and lead
  somewhere.

  Completing sign-in no longer announces an admin session before the admin
  requirement has been checked, which previously produced a success message
  immediately followed by the no-access screen contradicting it. The account is
  routed to the no-access screen with a message that matches.

  Fallback sign-in methods are no longer re-derived from local email and phone
  patterns. An identifier the server accepted but the pattern rejected had every
  method filtered out, and the screen then reported that none were returned,
  which was untrue.

  Magic-link resend and change-identifier controls disable while a request is in
  flight, so the resend cannot be pressed repeatedly into a run of duplicate
  emails. A failed magic-link verification now offers a way back to sign-in
  instead of being a dead end. A failed OAuth redirect start reports why instead
  of silently reverting the button. An account without admin access can sign out
  and switch accounts from the no-access screen, which previously required
  clearing cookies. Sign-in, OAuth, and magic-link errors are marked as alerts so
  screen readers announce them.

- 4b3a88f: Make the app shell keyboard and screen-reader operable.

  The account menu now advertises that it opens a menu and whether it is open,
  uses menu semantics, closes on Escape, moves focus into the popup on open, and
  returns it to the trigger on close. It previously closed only on an outside
  pointer press.

  The mobile navigation drawer keeps Tab within its bounds, matching the
  behaviour the shared dialog already had. Both now share one focus-trap helper
  rather than two copies. The persistent navigation rail appears from the `lg`
  breakpoint (1024px) rather than `xl` (1280px), so common laptop and landscape
  tablet widths keep it.

  There is a skip-to-content link targeting the main region, and non-essential
  motion is disabled when the system reports a reduced-motion preference.

  The document title reflects the current screen, so tabs, history entries, and
  bookmarks are distinguishable and screen readers announce the change. The
  developer theme reports a dark colour scheme in both modes, matching the
  palette it actually renders, so native form controls and scrollbars no longer
  appear light against its dark surfaces.

- 2cf2833: Adopt `@seamless-auth/types` 0.4.0 as the single source of truth for API types.

  Removes `src/types/user.ts` and `src/types/authEventTypes.ts` and repoints every
  hook, page, and component at the published schemas, so request and response
  shapes can no longer drift from the API.

  The auth event filter list on the Events page now comes from the package. That
  drops `bootstrap_admin_granted` and `bootstrap_admin_check_skipped`, which the
  API does not emit, and adds `magic_link_failed`, which it does.

- 4d5e6e9: Expose the charts to assistive technology and give the line chart an empty
  state.

  Both charts are now announced as a single image with a summary of what they
  show. The line chart carries a visually hidden data table as its text
  alternative, and the pie chart's categories are rendered as an interactive
  legend, which is both its text alternative and the keyboard route to the
  filtering the segments offer. The segments were previously clickable by mouse
  only, and nothing indicated they were interactive at all.

  With an empty dataset the line chart drew its axes and legend and nothing else,
  so a quiet deployment was indistinguishable from a chart that failed to load.
  It now renders an explicit no-data message, matching the pie chart on the same
  screens.

### Patch Changes

- 4256b5b: Fix the user directory, user detail, and the create and edit dialogs.

  The create and edit dialogs read the available roles list but ignored its
  loading and error states, so a failed roles request left an empty roles area
  and a permanently disabled submit with no explanation and no way out. A load
  failure is now reported with a retry, and "roles could not be loaded" is
  distinguished from "no roles are configured".

  Both dialogs show an in-progress label for the create or update request itself,
  not only for the verification step that precedes it, so the dialog no longer
  looks stalled while saving.

  Revoke-sessions and delete-user on the user detail screen disable and show
  progress while their request is in flight, matching the device replacement
  control alongside them. The suspicious signals tile no longer describes failed
  sign-ins in its supporting text while counting something else.

  Deleting the only row left on a page past the first now steps back a page
  instead of leaving the table on an offset beyond the end of the result set. The
  directory's page-scoped tiles are labelled as describing the current page.

- 1148be2: Remove the dead Bootstrap event category and the misspelled `notication_sent`
  match, and type the category rules against `AuthEventType`.

  The API dropped the `bootstrap_admin_` events, so the Bootstrap quick filter
  could never match anything. An operator could still select it and get an empty
  result with no explanation. `notication_sent` was a typo sitting next to
  `notification_sent`, matching nothing.

  The `exact` matcher now takes `AuthEventType` values rather than plain strings,
  so retiring an event upstream fails the build here. Two tests cover the other
  direction: no category may be unreachable by every known event type, and no
  known event type may fall through to Other.

- 40f9186: Surface the actionable detail from a validation error instead of the generic reason. The auth API
  answers `{ error, message? }`, where `error` carries the reason and `message` optional detail, so a
  rejected role assignment returns `error: "Invalid roles"` alongside
  `message: "Roles not available on this instance: admin:reed"`. Only the second tells an operator
  which role to fix, and the toast showed the first.

  The detail now wins when both are present, with the reason used when the detail is missing or does
  not look like operator-facing prose. The existing safety rules are unchanged: only validation
  statuses surface upstream text, machine codes and overlong values are still suppressed, and 5xx
  never surfaces.

- 9cc237d: Compare table values by type when sorting, and stop the sort indicator implying
  it covers the whole result set.

  Every value was stringified and compared with `localeCompare`, so numeric
  columns ordered 1, 10, 100, 2. Numbers, booleans, dates, and ISO date strings
  are now compared by value, and remaining strings use a numeric-aware collation.
  Empty cells sink in both directions rather than displacing real values.

  Sorting still applies to the rows the table holds, which on a paginated screen
  is one page. The indicator now says so rather than reading as though the
  full set is ordered.

## 0.3.0

### Minor Changes

- c84a18d: Add OAuth sign-in to the admin login screen and move onto the published
  `@seamless-auth/react` 0.5.0 SDK. Administrators who are not signed in can now
  continue with any configured OAuth provider alongside the existing passkey,
  magic-link, and OTP options, with a dedicated `/oauth/callback` route that
  completes the authorization-code flow and lands on the originally requested
  page. Access stays gated on the admin role, so a non-admin identity is still
  turned away. The SDK upgrade migrates every auth call from the old
  `Response`/`.ok` shape to the `{ data, error }` result returned by 0.5.0.
- 9bad7b5: Manage OAuth providers through the dedicated per-provider API routes instead of
  the whole-config patch. Adding, editing, enabling, disabling, and removing a
  provider now each call `POST`/`PATCH`/`DELETE /system-config/oauth-providers`
  via a new `useOAuthProviders` hook and apply immediately (behind the step-up
  guard), rather than staging changes into the shared config draft and replacing
  the entire `oauth_providers` array on Save. This removes the last-write-wins
  clobber when two admins edit providers at once, and removals now ask for
  confirmation. Client secrets stay out of the UI: only the `clientSecretEnv`
  variable name is entered, never a raw secret.
- f726eac: Replace the browser's native confirmation popups with a styled, accessible
  in-app dialog. Destructive actions (deleting a user, revoking sessions, removing
  an available role or an organization member, and preparing a device
  replacement) now open a themed confirmation that matches the rest of the console
  and traps focus, closes on Escape, and returns focus to the trigger. A new
  useConfirm hook exposes this as a promise, so callers await the operator's
  choice instead of calling window.confirm.

### Patch Changes

- 39bb044: Fix user updates failing for anyone without a phone number. The edit forms model
  an empty phone field as `""` and sent it on every save, but the API accepts a
  phone number or `null` and rejects `""`, so the whole request failed with a 400.
  Editing a user who had no phone was impossible, including changes that only
  touched roles. An empty or whitespace-only phone is now sent as `null`, which is
  how the API clears the field. This covers both the admin Edit User dialog and the
  Profile page, which share the same update hook.
- 8deda5a: Fix system configuration saves failing with an "invalid payload" error. The page
  now sends only the fields you changed, instead of echoing the full configuration
  back to the API. The full object included read-only keys (such as frontend_url)
  that the strict update endpoint rejects, which caused every save to fail after
  step-up verification.

## 0.2.0

### Minor Changes

- 02a6bba: Add a same-origin build variant so an auth instance can serve the dashboard at
  `/console` on its own domain. A new `build:console` script sets
  `VITE_BASE_PATH=/console/` and `VITE_SAME_ORIGIN=true`, deriving the auth API base
  from the page origin and serving assets and routes under `/console`. The existing
  root build is unchanged and still uses runtime config injection or the baked
  `VITE_API_URL`.

## 0.1.1

### Patch Changes

- 957b9af: fixes an issue with table data not being aligned or running off or hidden

## Earlier releases

- Baseline before Changesets-managed releases. Tagged releases from this period
  are listed under the repository's Releases page.
