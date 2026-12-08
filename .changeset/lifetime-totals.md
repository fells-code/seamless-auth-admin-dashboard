---
"seamless-auth-admin-dashboard": minor
---

Overview shows lifetime totals: users created, successful sign-ins with the attempt count and success rate, passkey sign-ins, OTP codes sent, and audit events, with the date counting started. The figures come from the auth API's `GET /internal/metrics/lifetime` and do not follow the range selector. Against an API without that route the section is hidden.
