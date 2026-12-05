# Discovery and call flow

The current interface is a camera-first random video chat, not the old profile-card flow documented here previously.

## 1. Camera preview and consent

- Users without a saved profile photo are redirected to Profile and must capture and save one with their camera before discovery; the server also rejects matching requests without a saved photo.
- The user presses **Start video chat**.
- While starting and searching, the app hides its navigation so the preview and discovery controls have the full workspace.
- The client checks that Socket.IO is connected, requests camera/microphone access, and displays a local preview.
- Only then does the client emit `matching:enter`.
- The server loads the profile from the database; it does not trust profile details supplied by the browser.

## 2. Mutual matching

- A person is eligible only while their authenticated socket is in the matching queue.
- The server proposes a pair and removes both from the queue while they decide.
- Both clients receive `matching:proposal` with a six-second deadline and can choose **Match** or **Skip**.
- If both choose **Match**, the call starts immediately. If neither skips, the server starts the call when the six-second timer ends. A **Skip** from either person cancels the proposal and returns both to the queue.
- A skipped pair is excluded in both directions for 3 minutes when no other users are online, or 10 minutes when at least one other user is online. The cooldown is stored in Redis, so reconnecting does not immediately pair them again.
- Only after confirmation does the server create one shared call ID, select an initiator, and emit `matching:confirmed`.
- A 30-second queue timeout returns the client to the idle screen with a visible message. The user can also cancel at any time.

## 3. WebRTC connection

- Each client joins the shared call after local media is ready.
- The server checks call membership and waits for both participants before emitting `call:ready`.
- The designated initiator creates the offer; the other peer answers. `simple-peer` signals are relayed only within that call room.
- The client displays the remote stream when available, tracks actual peer connection status, and stops media tracks when the call ends or the page is left.
- The current ICE configuration uses STUN only, so some networks will require a TURN service.

## 4. Ending and adding a friend

- Ending a call notifies the other participant and records the duration only if the peers connected.
- Browser back displays a confirmation. Cancelling restores the call route; confirming ends the call and returns to Discover.
- An in-call friend request creates a friendship only when the recipient accepts it; they can reject it, and call duration alone never creates a friendship.

## Message flow

- During an active call, either participant can open the side-by-side call chat, whether or not they are friends. The server verifies active-call membership and relays messages only to that call room; these messages are temporary and are not saved.
- Outside calls, direct messages remain limited to accepted friends. The server persists those messages and notifies an online recipient. The conversation screen de-duplicates message IDs so real-time events and acknowledgments do not display duplicates.
