# Feature status

This list reflects the current implementation; it replaces the previous checklist, which marked several incomplete or simulated features as finished.

## Implemented in the current app

- Username/password registration, login, token verification, and logout.
- Profile editing and camera-only avatar capture; a saved profile photo is required before discovery.
- Friends, friend requests, and direct-message screens.
- Six-second match proposal with immediate mutual acceptance, automatic matching at timeout, either participant able to skip, and a 3/10-minute pair cooldown based on whether other users are online.
- Camera/microphone preview before entering the queue.
- Navigation-free discovery while searching and an optional side-by-side, temporary in-call chat for both participants, even when they are not friends.
- In-call live video effects: 15 looks, brightness/contrast/saturation controls, four virtual backgrounds, and a private on-device custom background upload.
- Shared call ID, WebRTC offer/answer and ICE signaling through Socket.IO, and media controls.
- Call duration, hang-up handling, and browser-back confirmation during a call.
- In-call friend requests prompt the recipient to accept or reject; a call alone never creates a friendship.
- Socket-authenticated presence and real-time direct messages, which are limited to accepted friends. In-call chat is scoped to active call participants and is not persisted.

## Known gaps and constraints

- The video-call ICE configuration includes STUN only; TURN is required for reliable calls across restrictive networks.
- The matching queue is held in the local Socket.IO adapter and is not coordinated across multiple server instances.
- Rate limiting is intentionally not configured. This creates a significant spam and availability risk.
- Reporting, moderation, age assurance, and user-facing blocking controls are incomplete.
- There is no end-to-end encryption for stored messages.
- There is no automated backend test suite. The client lint script is present, but no ESLint configuration is checked in.
- Some existing REST discovery and interaction endpoints are not used by the current camera-first discovery screen.

## Core flow

1. A user opens Discover and explicitly starts video chat.
2. The browser requests camera and microphone permission and shows a local preview.
3. The user enters the queue; the server proposes another queued user and gives both six seconds to choose **Match** or **Skip**.
4. If both choose **Match**, or the timer ends without a skip, the server issues a shared call ID. A skip from either person returns both to searching for other people.
5. The peers join with local media and exchange `simple-peer` signals over Socket.IO.
6. Either person can end the call. A friendship is created only after the recipient accepts an in-call friend request.

See [FLOW_EXPLANATION.md](./FLOW_EXPLANATION.md) for the call-state details and [TEST_INSTRUCTIONS.md](./TEST_INSTRUCTIONS.md) for manual verification.
