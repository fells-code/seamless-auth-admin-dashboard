# AGENTS.md

This file is for coding agents working in the Seamless Auth Admin Dashboard repository.

It describes the codebase as it exists today. Use it to preserve the strongest current patterns, avoid known traps, and make changes that fit the repo instead of fighting it.

## Working Standards (fells-code baseline)

These rules apply to every repository in the fells-code org. Repo-specific
guidance may extend them but must not contradict them.

### Attribution

- Commit and open PRs solely under the repository owner's identity. Never
  commit under an agent or assistant identity.
- Never attribute work to an AI assistant: no `Co-Authored-By: Claude` (or any
  assistant) trailers, no "Generated with" / "Created with Claude" notes, and no
  assistant branding or emoji anywhere in commit messages, PR or issue titles
  and descriptions, changesets, code comments, or docs.

### Comments

- Comment only when the code genuinely needs explaining: a non-obvious reason, a
  gotcha, or an invariant. Never narrate what the code plainly does.

### TODOs

- Every `TODO`/`FIXME` must reference a ticket, e.g. `// TODO(#123): ...`.
  Do not leave a bare TODO. If no ticket exists, create one first.

### Commits & branches

- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `test:`).
- Descriptive branch names (`feat/...`, `fix/...`); never a `claude/` or other
  tool-generated prefix.

### Public-facing text

- No em dashes in commit messages, code comments, PR or issue text, changesets,
  or docs. Use a comma, parentheses, or a separate sentence.

### Before declaring work done

- All code quality checks must pass before you open a PR or call the work done:
  tests, linting, type checks, and formatting. Run them and report the real
  output; do not open a PR while any check is failing.
- Typical commands: `npm run typecheck`, `npm run lint`, `npm run format:check`
  (or `npm run format`), and `npm test`. Never claim a change works without
  running them.
- Match the surrounding code's style, naming, and comment density.

## Purpose

This project is a React/Vite admin dashboard for operating a Seamless Auth deployment.

It is an operator console, not a marketing site and not a design-system-heavy frontend. The dashboard is meant to:

- expose operational visibility into auth activity
- let admins manage users, sessions, security posture, and system configuration
- run as a static frontend served by nginx
- read runtime config at container startup
- talk directly to the Seamless Auth API

## Runtime Model

The app is built as static assets and served from nginx in production.

Important runtime details:

- `index.html` loads `/config.js` before the app bundle
- `entrypoint.sh` writes `window.__SEAMLESS_CONFIG__`
- `src/lib/runtimeConfig.ts` reads runtime config first, then falls back to `import.meta.env`
- `src/lib/api.ts` builds requests from `API_URL` and the fixed `/auth` server-adapter path
- `public/favicon.ico` is the primary favicon and is linked directly from `index.html`

Treat runtime config injection as a real product requirement. Do not replace it with build-time-only config unless explicitly asked.

## High-Level Architecture

The current architecture is straightforward and mostly healthy:

- `src/pages`: top-level route screens and page-specific UI state
- `src/hooks`: server reads/writes via TanStack Query
- `src/components`: reusable UI building blocks and app shell pieces
- `src/lib`: shared helpers and light domain utilities
- `src/types`: shared frontend types

The strongest existing pattern is:

1. page component owns local UI state
2. dedicated hook owns data fetching or mutation
3. shared component renders repeated UI patterns

Prefer extending that pattern over introducing new abstraction layers.

## App Shell And Routing

The app is bootstrapped in `src/main.tsx` with:

- `QueryClientProvider`
- `BrowserRouter`
- `ThemeProvider`
- `App`

Routing lives in `src/App.tsx`.

Current route model:

- `/unauthenticated`
- `/login`
- `/verify-magiclink`
- `/`
- `/users`
- `/users/:id`
- `/organizations`
- `/roles`
- `/custom-claims`
- `/applications`
- `/resources`
- `/webhooks`
- `/login-hooks`
- `/enrollment`
- `/coverage`
- `/sessions`
- `/events`
- `/security`
- `/audit-streaming`
- `/system`
- `/policy`
- `/profile`

Public auth routes are wrapped in `PublicAuthRoute`. Authenticated dashboard routes are wrapped in
`RequireAuth`, which requires `admin:read` access. The legacy `admin` role and `admin:write` satisfy
that read check through `hasScopedRole`.

## Auth Model

Auth is handled through `@seamless-auth/react`.

Current behavior:

- `AuthProvider` wraps the app
- `RequireAuth` blocks rendering until auth state resolves
- `PublicAuthRoute` keeps `/login` and `/verify-magiclink` available to unauthenticated users, but redirects already-authenticated admins back to the protected dashboard destination
- `SignIn.tsx` uses the Seamless Auth headless client for passkey-first sign-in with magic-link, email OTP, and phone OTP fallbacks
- protected route refreshes preserve the last visited route
- public auth routes are excluded from last-protected-route storage
- non-admin or unauthenticated users trying to access dashboard routes are redirected to `/unauthenticated`
- API requests are sent with `credentials: "include"`

Important current-state note:

- `src/lib/runtimeConfig.ts` supports runtime API URL injection
- `src/lib/api.ts` always targets the server-adapter `/auth` path
- `src/App.tsx` passes the API URL to `AuthProvider`

If you change auth behavior, inspect all three files together.

## Appearance And Theme System

The app now has a real appearance system.

Current behavior:

- `ThemeProvider` owns the appearance context
- appearance is persisted in local storage
- theme selection lives in the username dropdown via `UserMenu`
- light and dark modes are supported for each theme
- current themes are `autumn`, `winter`, `summer`, `spring`, and `developer`

When touching styling:

- prefer CSS variable driven colors from `src/index.css`
- preserve the theme token model rather than hardcoding one palette
- reuse shared primitives like `Table`, `Section`, `Skeleton`, `StatCard`, `Tabs`
- use existing utility classes like `btn`, `btn-primary`, `btn-secondary`, `btn-danger`

The old “single earthy palette” assumption is no longer true. The UI should stay coherent across multiple themes.

## API Conventions

The frontend assumes a backend split roughly like this:

- `/admin/*`: admin operations and admin-facing entity reads
- `/internal/*`: metrics, observability, analytics, anomalies
- `/system-config/*`: system settings and roles

Existing hook style is simple and should remain simple:

- keep fetch logic in `src/hooks`
- call `apiFetch(...)` directly from hooks
- use stable `queryKey`s
- invalidate affected queries in mutation `onSuccess`

Important current API contract:

- `apiFetch` prepends the fixed `/auth` server-adapter path.
- Admin user deletion calls `DELETE /admin/users` with `{ "userId": "..." }` in the JSON body, which becomes `DELETE /auth/admin/users` at the dashboard boundary.
- Do not change user deletion back to `DELETE /admin/users/:userId`; that route is not part of the current Seamless Auth API contract.

List endpoints that filter server-side answer with `appliedFilters`. When it is missing, the API
ignored the filters and returned every row, so hide the controls and say so. A paged `Table` should
get `filter`, `sort` and `onSortChange` from the query, never narrow the loaded page, and use
`usePagination` for its page size.

Prefer adding a new dedicated hook over inlining `fetch` inside a page.

Every admin write the API guards with step-up calls `ensureStepUp()` from `useStepUpGuard` before
the mutation. `apiFetch` also handles `403 { error: "step_up_required" }` centrally: it asks
`StepUpRequiredHandler` for a step-up and retries the request once, so a window that lapses
mid-task prompts instead of failing. `ApiError.code` carries the API's `error` code for branching
(for example `policy_version_conflict`). `ApiError.details` carries the API's `details` unparsed;
`describeRefusal` in `src/lib/roleRefusals.ts` turns the role and permission refusals into text.
`describeWriteRefusal` in `src/lib/callouts.ts` adds the field issues of an `invalid_request`
refusal, and `describeCalloutFailure` turns a webhook, login hook or sink failure reason into text.

For a route that answers with a file rather than JSON (the coverage CSV, the audit
export), use `apiDownload(path, fallbackName)` and `saveBlob` from `src/lib/csvExport.ts`.
`apiDownload` shares `apiFetch`'s credentials and error handling and takes the filename
from `Content-Disposition`. These downloads only work through an adapter that passes the
body through unparsed.

## Page Responsibilities

Current page intent:

- `SignIn.tsx`: custom Seamless Auth headless-client sign-in flow for admins
- `MagicLinkVerification.tsx`: magic-link callback verification and session refresh
- `Overview.tsx`: operator landing page with stats, charts, and investigation entry points
- `Users.tsx`: user directory with search, column filters and sort applied by the API across every user and kept in the URL, plus create, edit, and delete actions
- `UserDetail.tsx`: single-user overview, sessions, credentials, events, and anomalies
- `Organizations.tsx`: organization directory, details, and membership management
- `Roles.tsx`: the permission catalogue, organization role catalogue, and what each role grants. Instance roles are listed for their mappings but stay defined in `SystemConfig.tsx`. An API older than v0.23 answers 404 on these routes, which is a state of its own rather than an error
- `CustomClaims.tsx`: custom claim sets per instance role, organization role and OpenID Provider client. The reserved names and budget come from the API's list response; `src/lib/customClaims.ts` checks a set before step-up and finds claims two roles of one kind set (the role whose name sorts last wins, as in the API)
- `Applications.tsx`: OpenID Provider applications (clients): create and edit, public and confidential clients, redirect URI checks (https, loopback, private-use), secret rotation shown once, key registration, the resources and scopes each application may use, session exchange and notice action origins, and links between applications (`OidcApplicationLinks`). Shared-secret clients are marked as weaker. The v0.23 settings are sent only to an API that returns them on the application, and a 404 on the links route is shown as needing v0.23
- `Resources.tsx`: OpenID Provider resources (APIs), their audience identifier, scopes, and token TTL
- `Enrollment.tsx`: passkey enrollment status by user, and enrollment invites
- `Coverage.tsx`: authentication coverage report for assessments, with the API's CSV download
- `Sessions.tsx`: global session inventory with API-side search, activity filters and sort, and revoke actions
- `Events.tsx`: auth event browsing and filtering, including grouped quick filters
- `Webhooks.tsx`: webhook endpoints, secret rotation (shown once through `SigningSecretDialog`), test events, and the delivery log with its dead letter view, cursor paging and redeliver
- `LoginHooks.tsx`: one login hook per trigger, its failure mode, test call, secret rotation, and invocation log
- `Security.tsx`: anomaly and login-stat visibility with drill-down links, plus the audit trail panel (integrity check and NDJSON export)
- `SystemConfig.tsx`: editable system settings and roles (including the OpenID Provider switch, issuer, CLI application (`oidc_cli_client_id`), client secret, and third-party client settings), plus hosted page branding (saved on its own through `HostedUiBrandingEditor`, with contrast checks from `src/lib/hostedUi.ts`)
- `AuditSinks.tsx`: audit streaming sinks (OTLP and syslog). Credentials are env var names only, and a value typed in their place is refused before any write. A turned-off sink that is behind still holds audit retention, and the page says so
- `Policy.tsx`: staged sign-in policy: draft versus published diff, dry run, publish, version history and rollback
- `Profile.tsx`: current user profile, sessions, and credentials
- `Unauthenticated.tsx`: access-required state and redirect handling

When adding new behavior, keep the page focused on composition and UI state. Put server interaction into hooks.

## Testing And Tooling

The repo now has a real frontend testing setup.

Current scripts:

- `npm run lint`
- `npm run format`
- `npm run format:check`
- `npm run typecheck`
- `npm test`
- `npm run coverage`
- `npm run test:e2e`
- `npm run test:e2e:ui`
- `npm run build`

Release workflow:

- `.github/workflows/release.yml` prepares a Changesets version PR when changes land on `main`
- it should run `npm run version-packages` through `changesets/action`
- it should not run `changeset publish`; this package is private and is never published to npm
- once that version PR is merged there are no changesets left, so the same workflow tags
  `v<version>` and creates the GitHub Release from the matching `CHANGELOG.md` section
- tagging is idempotent: if the tag already exists the release steps are skipped
- pushes made with `GITHUB_TOKEN` do not trigger other workflows, so the tag push does not
  start `docker-publish.yml`. Release.yml calls that workflow directly through
  `workflow_call`, which is why it accepts an `image_tag` input as well as a tag push

Current test stack:

- Vitest, Testing Library, and jsdom for components, hooks, and helpers
- Playwright for the built app in a real browser

Coverage is configured in `vite.config.ts` and currently focuses on shared components and `src/lib` helpers. `test.include` is scoped to `src`, so the Playwright specs are not picked up by `npm test`.

When changing shared behavior, add or update tests. This repo is now in a state where test coverage is expected, not optional.

### End-to-end tests

`e2e/` runs the built SPA against a mocked `/auth/*` backend, so runs are deterministic and need no live API. Run them with `npm run test:e2e`, and `npx playwright install chromium` once before the first run.

The pieces, and the rules that keep the suite honest:

- `e2e/mockApi.ts` intercepts every `/auth/*` call. Registered paths are written the way the dashboard's hooks write them (`/admin/users`), and the `/auth` adapter prefix is stripped on the way in. Registrations match last-first, so a spec overrides one endpoint and inherits the rest.
- An `/auth/*` call with no registration answers 501 and is recorded. The fixture fails the test at teardown, so a newly added request cannot pass as an empty screen.
- `e2e/personas.ts` seeds a working deployment plus the three personas. `GET /users/me` is what the SDK bootstraps from, so that is what makes a protected route render. Step-up reports fresh by default; specs about step-up override it.
- `e2e/factories.ts` builds entities against a frozen clock (`page.clock.install`), so relative copy and relative ranges do not drift between runs.
- `e2e/webauthn.ts` drives a CDP virtual authenticator. Passkey ceremonies need a registrable relying-party ID, which is why the app is served from `localhost` and not `127.0.0.1`.

When adding a spec:

- start from `signInAs(persona, path)` and override only the endpoints the spec is about
- assert through roles and accessible names rather than CSS classes
- cover the happy path plus the empty, loading, and error states of whatever is under test
- never add a wait on a fixed delay; wait on the state the app reaches

## Preferred Coding Conventions

For future work, prefer these conventions already visible in the better parts of the repo:

- thin pages, focused hooks
- one hook per backend resource or mutation
- reuse shared components before creating page-specific copies
- preserve runtime config support
- keep types close to the frontend boundary
- prefer small helpers in `src/lib` over large utility layers
- keep routing explicit in `App.tsx`
- keep URL-driven filter state where it already exists, especially in `Events`

For styling:

- extend `src/index.css` tokens and utilities when needed
- prefer current token names and button classes over ad hoc colors
- preserve existing section/card/table patterns
- keep new UI theme-aware

## Rough Edges To Know Before Editing

These are current-state issues. Do not ignore them when working nearby.

### Runtime and UX inconsistencies

- The dashboard assumes the SeamlessAuth server adapter is mounted at `/auth`
- The unauthenticated access-required screen now routes to `/login`; keep that behavior intact when changing auth routes
- `src/components/Sidebar.tsx` reads the footer version from `package.json`; avoid hardcoding versions there
- `index.html` includes `/config.js`, which produces a Vite build warning, but is intentional for runtime config injection

### API and adapter alignment

- The dashboard talks to the Seamless Auth server adapter at `/auth/*`, while the upstream API routes are defined without that prefix
- Destructive admin mutations should be checked against the upstream Seamless Auth API and the server adapter together before changing dashboard paths
- `DELETE /auth/admin/users` expects a JSON body containing `userId`; the upstream API route is `DELETE /admin/users`

### Query invalidation and data flow

- `src/hooks/useRevokeSession.ts` invalidates `["sessions"]`, but related user detail/profile data should be checked when working on session flows
- mutation invalidation is better than before, but still not uniformly comprehensive across every screen

### Data-shape inconsistencies

- some pages and hooks still mix backend-style fields and frontend-style fields, for example `ip_address` vs `ipAddress`
- a few local ad hoc types still exist where shared types could be reused

### Testing gaps

- chart components are still largely untested
- `Table.tsx` has decent coverage but still leaves some interaction branches untested
- page-level integration coverage is lighter than shared component coverage

When touching these areas, prefer nudging the code toward consistency rather than copying the inconsistency forward.

## Patterns To Strengthen

When making changes, bias toward these improvements:

- share types instead of redefining them per page when practical
- keep mutation invalidation comprehensive for every affected screen
- keep filter state and deep-link behavior consistent with the URL
- add tests for shared behavior and non-trivial hooks/components
- keep auth/runtime wiring consistent across provider setup, config helpers, and API calls

## Patterns To Avoid

Avoid introducing more of the weaker patterns already present:

- inline network requests in page components
- new one-off styling systems or hardcoded random colors
- duplicate local types without reason
- visible UI actions that do nothing
- broad refactors that rewrite page structure without a clear product reason
- tests that only snapshot markup without validating behavior

## Safe Change Workflow For Agents

When making a change:

1. identify the page and user-facing behavior involved
2. find the hook that owns the relevant backend interaction
3. inspect shared components before creating new UI primitives
4. preserve runtime config and auth assumptions
5. verify query invalidation for every impacted screen
6. add or update tests when shared behavior changes
7. run `npm run lint`
8. run `npm run typecheck`
9. run `npm test`
10. if changing Docker or runtime behavior, also inspect `Dockerfile`, `nginx.conf`, `entrypoint.sh`, and `index.html`

## Where To Start For Common Tasks

For a new page:

- add the route in `src/App.tsx`
- create the page in `src/pages`
- create dedicated hooks in `src/hooks` if the page talks to the backend
- reuse `Layout`, `Section`, `Table`, `Skeleton`, and related shared components

For a new backend read:

- add a hook in `src/hooks`
- type the response close to the hook or promote to `src/types` if reused
- use `apiFetch`

For a new mutation:

- add a mutation hook
- invalidate all affected queries, not just the most obvious one
- wire UI actions through the mutation hook instead of inline fetch calls

For auth or deployment changes:

- inspect `src/App.tsx`
- inspect `src/lib/runtimeConfig.ts`
- inspect `src/lib/api.ts`
- inspect `index.html`
- inspect `entrypoint.sh`
- inspect nginx/Docker files if production behavior is involved

For shared UI or theme changes:

- inspect `ThemeProvider`, `UserMenu`, `ThemeToggle`, and `src/index.css`
- verify the result in both light and dark mode
- avoid color choices that only work in a single theme

## Verification Checklist

Before finishing work, check:

- does the change match the thin-page / hook-driven pattern?
- does it preserve runtime config behavior?
- does it fit the existing UI language across themes?
- are query keys and invalidations correct?
- did you avoid copying a known rough edge into a new place?
- did you update tests where shared behavior changed?
- do `npm run lint`, `npm run typecheck`, and `npm test` still pass?

## Bottom Line

This repo is strongest when it stays simple and explicit:

- explicit routes
- focused hooks
- shared primitives
- runtime-configurable deployment
- theme-aware operator UI
- test-backed shared behavior

Agents should preserve those strengths, document rough edges honestly, and improve consistency incrementally rather than by force-fitting a new architecture.
