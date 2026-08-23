---
name: Flask test-client quirks
description: How to reliably test multi-user auth flows in this project's environment
---

# Flask test-client quirks

**Rule:** When testing multi-user flows (admin vs trainer) with `app.test_client()`, use a SINGLE client and switch identities via `/logout` + `POST /login`. Do not create multiple concurrent clients with different sessions.

**Why:** In this environment, separate `app.test_client()` instances leak/share auth state — the most recent login (or `session_transaction` write) wins for ALL clients. This produced false test failures (403s for admin, wrong-user 200s) that looked like real authorization bugs but were artifacts.

**How to apply:** One client, sequential logout/login between role switches. Real HTTP requests through the running server are unaffected.

**Also:** The `runTest` callback and `subagent config {$kind:"testing"}` are NOT available in this environment — verify via Flask test client scripts, curl, logs, and screenshots.
