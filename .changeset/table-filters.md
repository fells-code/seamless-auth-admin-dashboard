---
"seamless-auth-admin-dashboard": minor
---

Filter and sort every user and session, not only the rows on screen. Users has column filters for role, verification and last sign-in, including "Signed in now" for users with a live session, and keeps them in the URL. The Sessions search and activity filters now cover every live session. Both need an auth API that answers with `appliedFilters`; against an older one the controls are hidden and the page says why. Users, Sessions, Events, Organizations and Enrollment let you choose 10, 25, 50 or 100 rows per page, remembered per table, and Users and Events start at 25. Paging deep into Events with several types selected no longer fails.
