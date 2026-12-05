# Getting Started - Quick Guide

## 🚀 Fastest Way to Start

### Windows (PowerShell)
```powershell
# Run the quick start script
.\quick-start.ps1
```

### Manual Setup (All Platforms)

#### 1. Prerequisites
- Node.js 18+ ([Download](https://nodejs.org/))
- Redis ([Windows](https://github.com/microsoftarchive/redis/releases) | [Mac](https://redis.io/docs/getting-started/installation/install-redis-on-mac-os/) | [Linux](https://redis.io/docs/getting-started/installation/install-redis-on-linux/))
- Supabase Account ([Sign up](https://supabase.com))

#### 2. Start Redis
```bash
# Windows
redis-server

# Mac/Linux
redis-server
```

#### 3. Setup Supabase

1. Create project at [supabase.com](https://supabase.com)
2. Go to SQL Editor
3. Copy and run `server/database/schema.sql`
4. Get credentials from Settings → API

#### 4. Install Dependencies

**Backend:**
```bash
cd server
npm install
```

**Frontend:**
```bash
cd client
npm install
```

#### 5. Configure Environment

**server/.env:**
```env
PORT=5000
NODE_ENV=development
SUPABASE_URL=YOUR_SUPABASE_URL
SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_KEY
REDIS_URL=redis://localhost:6379
JWT_SECRET=generate_a_random_32plus_character_string
CLIENT_URL=http://localhost:5173
```

**client/.env:**
```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

#### 6. Start Development Servers

**Terminal 1 (Backend):**
```bash
cd server
npm run dev
```

**Terminal 2 (Frontend):**
```bash
cd client
npm run dev
```

#### 7. Open Application
Navigate to: http://localhost:5173

## 📚 What to Try First

### Create Your Account
1. Click "Sign up"
2. Enter username (required)
3. Enter password (required)
4. Add an email if desired; email-based recovery is not configured yet.
5. Click "Create Account"

### Setup Your Profile
1. Go to Profile page
2. Take and save a profile photo with your camera; this is required before opening Discover.
3. Add a bio
4. Save changes

### Start a video chat
1. Open Discover and click **Start video chat**.
2. Allow camera/microphone access and check your local preview.
3. Join the queue. A call starts only when another person has also opted in.
4. Use the call controls or end the call at any time.
5. Select **Add friend** to send a request; the other participant can accept or reject it.

### Chat with Friends
1. Go to Messages
2. Select a friend
3. Send real-time messages

## 🎯 Key Concepts

### Discovery System
- Camera and microphone permissions are requested when you start, not on page load.
- Matching requires both participants to be in the queue.
- You can cancel while waiting.

### Video Calls
- **Mutual Match**: Both users must start matching.
- **Mutual Friend Opt-in**: Both users must choose to add each other.
- **Controls**: Mute, video off, end call

### Friends System
- **Search**: Find users by username
- **Requests**: Send and receive friend requests
- **Friends**: Message and call friends anytime

## 🛠️ Development Tips

### Hot Reload
Both frontend and backend support hot reload. Changes will automatically reflect.

### Database Changes
After modifying schema:
```sql
-- Run new migrations in Supabase SQL Editor
```

### Socket.io Debugging
```javascript
// In browser console
localStorage.debug = 'socket.io-client:*';
```

### API Testing
```bash
# Test health endpoint
curl http://localhost:5000/health

# Test with authentication
curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:5000/api/users/profile
```

## 📂 Project Structure

```
├── client/          # React frontend
├── server/          # Node.js backend
├── README.md        # Main documentation
├── setup.md         # Detailed setup
├── FEATURES.md      # Feature list
└── DEPLOYMENT.md    # Production deployment
```

## 🐛 Common Issues

### "Cannot connect to Redis"
```bash
# Start Redis server
redis-server

# Test connection
redis-cli ping
# Should return: PONG
```

### "Database connection failed"
- Check Supabase URL and keys in `.env`
- Ensure schema.sql was run successfully
- Check Supabase dashboard for errors

### "Socket connection failed"
- Ensure backend is running on port 5000
- Check VITE_SOCKET_URL in client/.env
- Verify CORS settings in server

### "Port already in use"
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Mac/Linux
lsof -ti:5000 | xargs kill -9
```

## 📖 Learn More

- **API Documentation**: Check `server/src/routes/` for all endpoints
- **Components**: Check `client/src/pages/` and `client/src/components/`
- **Database Schema**: See `server/database/schema.sql`
- **Features List**: Read `FEATURES.md`
- **Deployment**: Read `DEPLOYMENT.md`

## 💡 Pro Tips

1. **Use Modern Browser**: Chrome, Firefox, or Edge for best WebRTC support
2. **HTTPS Required**: Camera/microphone access needs HTTPS outside localhost
3. **Camera Permission**: Allow camera/mic access when prompted
4. **Redis Persistence**: Configure Redis to save data for production
5. **Environment Variables**: Never commit `.env` files to Git
6. **TURN Required for Reliability**: The current sample config includes STUN only; some networks will not connect without TURN.
7. **No Rate Limits**: Rate limiting is intentionally absent; do not expose this prototype publicly without an abuse-protection plan.

## 🤝 Contributing

Found a bug or want to add a feature?
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📞 Support

Having issues?
1. Check troubleshooting section in `setup.md`
2. Review error logs in terminal
3. Check browser console for frontend errors
4. Verify all environment variables are set

## 🎉 You're Ready!

Your local prototype is ready for manual testing. It is not ready for public deployment; review the limitations in [README.md](./README.md) first.

---

**Next Steps:**
- [ ] Customize the UI colors in `tailwind.config.js`
- [ ] Add your logo to `client/public/`
- [ ] Configure email service for password recovery
- [ ] Set up error tracking (Sentry)
- [ ] Deploy to production (see `DEPLOYMENT.md`)

Happy Coding! 🚀
