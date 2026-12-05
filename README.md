# Random Meet

Random Meet is an early-stage, one-to-one video-chat and friends prototype built with React, Express, Socket.IO, Supabase, and Redis. It is not production-ready; the implementation and feature notes below describe the current code rather than aspirational features.

## Current experience

- Register and sign in with a username and password.
- Preview your camera and microphone before joining the matching queue.
- Match only with another person who has also chosen to start.
- Establish a one-to-one WebRTC call through Socket.IO signaling.
- End the call or leave with a browser-back confirmation.
- Send a friend request during a call; the recipient can accept or reject it.
- Use the friends and direct-message screens.

## Stack

- **Client:** React 18, Vite, Tailwind CSS, React Router, Zustand, Socket.IO Client, `simple-peer`
- **Server:** Node.js, Express, Socket.IO, Supabase, Redis
- **Media:** Peer-to-peer WebRTC; the sample ICE configuration includes STUN only

## Local setup

Requirements: Node.js 18+, a Supabase project, and a Redis instance.

1. Run `server/database/schema.sql` in the Supabase SQL editor.
2. Create `server/.env` with:

   ```env
   PORT=5000
   NODE_ENV=development
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=use-a-long-random-secret
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5173
   ```

3. Create `client/.env` with:

   ```env
   VITE_API_URL=http://localhost:5000
   VITE_SOCKET_URL=http://localhost:5000
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Install and start each app in separate terminals:

   ```powershell
   npm install --prefix server
   npm install --prefix client
   npm run dev --prefix server
   npm run dev --prefix client
   ```

5. Open `http://localhost:5173`. Camera and microphone access requires localhost or HTTPS.

## Important limitations

- **Rate limiting is not configured** in this project, as requested. This leaves sign-in, messaging, discovery, and upload endpoints vulnerable to spam and resource exhaustion; do not expose the service publicly without an abuse-protection plan.
- **TURN is not configured.** STUN-only WebRTC will fail for some networks. Add and test a TURN service before relying on calls outside local development.
- Matching state currently uses the Socket.IO server's in-process room adapter. Multi-instance deployment requires shared Socket.IO state and coordination; Redis presence alone does not provide that.
- User reporting, moderation, age assurance, and a complete safety workflow are not implemented. Do not launch an anonymous video-chat service publicly until these are designed and tested.
- Message transport and database storage are not end-to-end encrypted.
- The backend package does not define an automated test suite. The client build works; the configured lint command currently cannot run because the project has no ESLint configuration.

## Useful commands

```powershell
npm run build --prefix client
npm run lint --prefix client
node --check server\src\socket\socketHandler.js
```

`npm run lint` currently reports a missing ESLint configuration. See [TEST_INSTRUCTIONS.md](./TEST_INSTRUCTIONS.md) for a manual two-browser call check and [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment considerations.
