# Project Structure

```
Random-Meet/
├── client/                          # React Frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.jsx          # Main layout with sidebar
│   │   │   └── ProtectedRoute.jsx  # Route protection
│   │   ├── pages/
│   │   │   ├── Login.jsx           # Login page
│   │   │   ├── Register.jsx        # Registration page
│   │   │   ├── Dashboard.jsx       # Home dashboard
│   │   │   ├── Discovery.jsx       # Random user discovery
│   │   │   ├── Friends.jsx         # Friends management
│   │   │   ├── Messages.jsx        # Chat interface
│   │   │   ├── Profile.jsx         # User profile
│   │   │   └── VideoCall.jsx       # Video call interface
│   │   ├── store/
│   │   │   └── useAuthStore.js     # Auth state management
│   │   ├── utils/
│   │   │   ├── api.js              # API calls
│   │   │   ├── socket.js           # Socket.io client
│   │   │   └── callMedia.js        # Temporary local stream handoff
│   │   ├── App.jsx                 # Main app component
│   │   ├── main.jsx                # Entry point
│   │   └── index.css               # Global styles
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                          # Node.js Backend
│   ├── database/
│   │   └── schema.sql              # PostgreSQL schema
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js         # Supabase connection
│   │   │   └── redis.js            # Redis client & helpers
│   │   ├── controllers/
│   │   │   ├── authController.js   # Auth logic
│   │   │   ├── userController.js   # User operations
│   │   │   ├── friendController.js # Friends logic
│   │   │   ├── messageController.js# Messaging logic
│   │   │   └── discoveryController.js # Discovery logic
│   │   ├── middleware/
│   │   │   ├── auth.js             # JWT authentication
│   │   │   └── validation.js       # Input validation
│   │   ├── routes/
│   │   │   ├── authRoutes.js       # Auth endpoints
│   │   │   ├── userRoutes.js       # User endpoints
│   │   │   ├── friendRoutes.js     # Friends endpoints
│   │   │   ├── messageRoutes.js    # Message endpoints
│   │   │   └── discoveryRoutes.js  # Discovery endpoints
│   │   ├── socket/
│   │   │   └── socketHandler.js    # Socket.io events
│   │   └── index.js                # Server entry point
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
│
├── README.md                        # Main documentation
├── setup.md                         # Setup instructions
├── PROJECT_STRUCTURE.md             # This file
└── quick-start.ps1                  # Windows setup script
```

## Key Files Explained

### Backend Core
- **index.js**: Express server, Socket.io initialization, middleware setup
- **socketHandler.js**: Real-time events (calls, messages, matching, presence)
- **redis.js**: Sessions, presence, skip cooldowns, and active calls
- **database.js**: Supabase client configuration

### Frontend Core
- **App.jsx**: React Router setup, route definitions
- **Layout.jsx**: Sidebar navigation, user info display
- **useAuthStore.js**: Zustand store for authentication state
- **api.js**: Axios instance with interceptors, API methods
- **socket.js**: Socket.io client wrapper

### Key Features by File
1. **Discovery System**: Discovery.jsx, socketHandler.js (in-process matching room)
2. **Video Calls**: VideoCall.jsx, callMedia.js, socketHandler.js (call events)
3. **Friends System**: friendController.js, Friends.jsx
4. **Messaging**: messageController.js, Messages.jsx, socketHandler.js
5. **Authentication**: authController.js, Login.jsx, Register.jsx

## Tech Stack Summary

**Frontend**: React 18, Vite, TailwindCSS, Zustand, React Router, Socket.io-client, Axios, Lucide Icons
**Backend**: Node.js, Express, Socket.io, Supabase, Redis, JWT, bcrypt
**Database**: PostgreSQL (via Supabase), Redis
**Real-time**: Socket.io for signaling, WebRTC for P2P video

The matching queue is local to one Socket.IO process; `redis.js` does not provide shared queue coordination. Rate limiting is not configured. See [README.md](./README.md) for deployment limitations.
