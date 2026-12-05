# Project status

Random Meet is an early prototype, not a complete or production-ready service. Earlier versions of this document claimed that the entire platform was finished; those claims were incorrect.

## What is currently implemented

- React/Vite client with authentication, profile, friends, messaging, discovery, and call routes.
- Express/Socket.IO backend with Supabase persistence and Redis-backed sessions/presence.
- Camera-first discovery with mutual opt-in matching and a server-issued shared call ID.
- WebRTC offer/answer signaling through `simple-peer`, peer media controls, call cleanup, and a back-navigation warning.
- In-call friend requests with explicit accept/reject instead of automatic friendship based only on call duration.
- Direct messages delivered through one authenticated socket event and persisted once.

## Not ready for public launch

- No TURN configuration; some users will be unable to connect.
- Matching uses a per-process Socket.IO room and needs shared coordination before horizontal scaling.
- Rate limiting is intentionally absent. Public endpoints can be abused or overwhelmed.
- Reporting, moderation, age assurance, privacy review, and a complete safety process are not implemented.
- Stored messages are not end-to-end encrypted.
- The backend has no automated test suite; the client lint command lacks an ESLint configuration.
- Supabase, Redis, socket reconnects, and real two-user calls still need integration testing in the deployment environment.

Use [README.md](./README.md) for setup, [FEATURES.md](./FEATURES.md) for the current feature status, and [TEST_INSTRUCTIONS.md](./TEST_INSTRUCTIONS.md) for manual smoke checks.
