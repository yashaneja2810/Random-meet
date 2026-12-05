# 🎉 Welcome to Random Meet!

**An early-stage random video-chat and social prototype.**

## ⚡ Quick Start (Choose One)

### Option 1: Automated (Windows)
```powershell
.\quick-start.ps1
```

### Option 2: Manual (5 minutes)
1. **Start Redis**: `redis-server`
2. **Setup Supabase**: Run `server/database/schema.sql` in Supabase SQL Editor
3. **Configure**: Copy `.env.example` to `.env` in both `server/` and `client/`
4. **Install**: `cd server && npm install && cd ../client && npm install`
5. **Run**: 
   - Terminal 1: `cd server && npm run dev`
   - Terminal 2: `cd client && npm run dev`
6. **Open**: http://localhost:5173

## 📚 Documentation Index

| Document | Description |
|----------|-------------|
| **GETTING_STARTED.md** | Quick setup guide and first steps |
| **README.md** | Project overview and features |
| **setup.md** | Detailed installation instructions |
| **FEATURES.md** | Complete feature list and architecture |
| **DEPLOYMENT.md** | Production deployment guide |
| **PROJECT_STRUCTURE.md** | Codebase structure explanation |

## 🎯 Current Implementation

### Core Features
✅ Username/password authentication  
✅ Camera preview before matching  
✅ Mutual opt-in random matching  
✅ WebRTC signaling and live media controls  
✅ Mutual consent before adding a friend  
✅ Friends, direct messages, and online presence  

### Tech Stack
- **Frontend**: React 18 + Vite + TailwindCSS + Zustand
- **Backend**: Node.js + Express + Socket.io
- **Database**: Supabase (PostgreSQL) + Redis
- **Real-time**: Socket.io + WebRTC
- **Authentication**: JWT + bcrypt

## 🏗️ Architecture Overview

```
┌─────────────┐
│   React     │  ← Dark modern UI, curved icons
│   Client    │  ← Real-time updates via Socket.io
└──────┬──────┘
       │
  HTTP + WS
       │
┌──────▼──────┐     ┌─────────┐
│  Express +  │────▶│  Redis  │  ← Sessions, cooldowns, presence
│  Socket.io  │     └─────────┘
└──────┬──────┘
       │
┌──────▼──────┐
│  Supabase   │  ← User data, messages, friends
│ (Postgres)  │  ← Profile images
└─────────────┘
```

## 🎮 User Flow

1. **Register** → Username + Password (+ optional email)
2. **Discover** → Preview camera, then choose to join the queue
3. **Match** → Server pairs two people who are both ready
4. **Call** → WebRTC video chat; either person may leave
5. **Friends** → Both people choose Add friend to connect
6. **Profile** → Upload avatar, edit bio

## 📁 Project Structure

```
Random-Meet/
├── client/              # React frontend
│   ├── src/
│   │   ├── pages/      # Login, Register, Discovery, etc.
│   │   ├── components/ # Layout, ProtectedRoute
│   │   ├── store/      # Zustand auth store
│   │   └── utils/      # API, Socket clients
│   └── package.json
│
├── server/              # Node.js backend
│   ├── src/
│   │   ├── controllers/ # Business logic
│   │   ├── routes/      # API endpoints
│   │   ├── socket/      # Real-time events
│   │   ├── middleware/  # Auth, validation
│   │   └── config/      # Database, Redis
│   └── package.json
│
└── Documentation/       # This folder
```

## 🔑 Key Files

| File | Purpose |
|------|---------|
| `server/src/index.js` | Main server entry point |
| `server/src/socket/socketHandler.js` | Real-time events (calls, messages) |
| `server/database/schema.sql` | Database structure |
| `client/src/App.jsx` | React app + routing |
| `client/src/pages/Discovery.jsx` | Random discovery UI |
| `client/src/pages/VideoCall.jsx` | Video call interface |

## 🚀 Development Workflow

```bash
# Start backend (Terminal 1)
cd server
npm run dev

# Start frontend (Terminal 2)
cd client
npm run dev

# Access app
http://localhost:5173
```

## 🎨 Customization Quick Guide

### Change Colors
Edit `client/tailwind.config.js`:
```javascript
colors: {
  primary: {
    DEFAULT: '#6366f1',  // Change this
  }
}
```

### Modify Timers
The current matching timeout is 30 seconds. In-call friend requests require the recipient to accept; there is no auto-friend timer.

### Add Features
1. Add route in `server/src/routes/`
2. Add controller in `server/src/controllers/`
3. Create React component in `client/src/pages/`
4. Add route in `client/src/App.jsx`

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Redis error | Run `redis-server` |
| Database error | Check Supabase credentials in `.env` |
| Socket error | Verify backend is running on port 5000 |
| Port in use | Kill process: `taskkill /F /IM node.exe` (Windows) |

## 📊 System Design Highlights

### Scalability
- **Stateless API**: Can run multiple server instances
- **Redis for State**: Shared sessions, cooldowns, presence
- **WebRTC P2P**: Video doesn't go through server
- **Database Indexing**: Optimized queries
- **Connection Pooling**: Efficient database usage

### Security
- **Password Hashing**: bcrypt with salt rounds
- **JWT Tokens**: Secure session management
- **Input Validation**: Sanitized inputs
- **RLS Policies**: Database-level security

## 🎓 Learning Resources

### Understanding the Codebase
1. Start with `server/src/index.js` - see how server initializes
2. Check `server/src/routes/` - understand API endpoints
3. Look at `client/src/pages/` - see React components
4. Review `server/src/socket/socketHandler.js` - real-time events

### Key Concepts
- **JWT Authentication**: `server/src/middleware/auth.js`
- **Socket.io**: `server/src/socket/socketHandler.js`
- **State Management**: `client/src/store/useAuthStore.js`
- **API Integration**: `client/src/utils/api.js`

## 🌟 Next Steps

### Before public launch
- [ ] Configure and test TURN
- [ ] Add reporting, moderation, and age-safety workflows
- [ ] Decide on spam and abuse protections (rate limiting is currently absent)
- [ ] Coordinate the matching queue across multiple server instances
- [ ] Add email service for password recovery
- [ ] Add image sharing in messages
- [ ] Create admin dashboard

### Deploy to Production
- [ ] Read `DEPLOYMENT.md`
- [ ] Set up production Supabase
- [ ] Configure production Redis (Upstash/Redis Cloud)
- [ ] Deploy backend (Railway/Render)
- [ ] Deploy frontend (Vercel/Netlify)
- [ ] Configure custom domain

### Monitor & Improve
- [ ] Add error tracking (Sentry)
- [ ] Implement analytics
- [ ] Set up performance monitoring
- [ ] Create user feedback system

## 💪 Built With Best Practices

✅ Modern tech stack  
✅ Clean code architecture  
✅ Proper error handling  
✅ Security best practices  
✅ Scalable design  
✅ Responsive UI  
✅ Real-time features  
⚠️ Prototype; not ready for public deployment  

## 🤝 Need Help?

1. **Setup Issues**: Read `GETTING_STARTED.md`
2. **Feature Questions**: Check `FEATURES.md`
3. **Deployment**: Follow `DEPLOYMENT.md`
4. **Code Structure**: See `PROJECT_STRUCTURE.md`

## 🎉 You're All Set!

Your advanced random meeting platform is ready to connect people. 

**Happy Building! 🚀**

---

**Made with ❤️ for creating meaningful connections**
