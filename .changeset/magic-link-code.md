---
"seamless-auth-admin-dashboard": patch
---

Confirm magic links with the code from the link, for auth API 0.24. The verify screen reads `code` from the link's fragment, takes it out of the address bar, and confirms at once when the API reports the link was opened on the device that asked for it. Approving a link opened on another device sends the code too. Each link is verified once, even when the screen mounts twice. Older APIs ignore the code and keep working. Depends on `@seamless-auth/react` 0.21.0 and `@seamless-auth/client` 0.11.0.
