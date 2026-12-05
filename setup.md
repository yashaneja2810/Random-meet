# Random Meet - Local Setup Guide

## Prerequisites
- Node.js 18+ installed
- Redis installed and running
- Supabase account created

## Step 1: Supabase Setup

1. **Create a Supabase project** at https://supabase.com
2. **Run the database schema**:
   - Go to SQL Editor in Supabase Dashboard
   - Copy contents from `server/database/schema.sql`
   - Run the SQL script

3. **Get your credentials**:
   - Project URL: https://[your-project].supabase.co
   - Anon Key: Found in Settings → API
   - Service Role Key: Found in Settings → API (keep secret!)

## Step 2: Install Redis

### Windows:
```powershell
# Using Chocolatey
choco install redis-64

# Or download from: https://github.com/microsoftarchive/redis/releases
```

### Mac:
```bash
brew install redis
```

### Linux:
```bash
sudo apt-get install redis-server
```

**Start Redis:**
```bash
redis-server
```

## Step 3: Backend Setup

1. **Navigate to server directory:**
```bash
cd server
```

2. **Install dependencies:**
```bash
npm install
```

3. **Create `.env` file** (copy from `.env.example`):
```bash
PORT=5000
NODE_ENV=development

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your_super_secret_key_min_32_characters_long
JWT_EXPIRES_IN=7d

# CORS
CLIENT_URL=http://localhost:5173

# App Config
SKIP_COOLDOWN_MINUTES=3
MAX_PROFILE_IMAGE_SIZE_MB=5
```

4. **Start the server:**
```bash
npm run dev
```

Server will run on http://localhost:5000

## Step 4: Frontend Setup

1. **Navigate to client directory:**
```bash
cd client
```

2. **Install dependencies:**
```bash
npm install
```

3. **Create `.env` file** (copy from `.env.example`):
```bash
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

4. **Start the development server:**
```bash
npm run dev
```

Frontend will run on http://localhost:5173

## Step 5: Testing the Application

1. **Open browser** to http://localhost:5173
2. **Register** a new account (username + password)
3. **Optional:** Add an email. Email-based recovery is not configured yet.
4. **Take and save a profile photo with your camera** (required before Discover)
5. **Start discovering** random users!

## Production Deployment

### Backend (Node.js + Socket.io)

**Recommended platforms:**
- Railway.app
- Render.com
- DigitalOcean App Platform
- AWS EC2 + Load Balancer

**Environment variables needed:**
- All variables from `.env`
- Set `NODE_ENV=production`
- Use production Redis URL (e.g., Redis Cloud, Upstash)

### Frontend (React SPA)

**Recommended platforms:**
- Vercel
- Netlify
- Cloudflare Pages

**Build command:**
```bash
npm run build
```

**Environment variables:**
- Set all `VITE_*` variables to production URLs

### Important Production Risks

1. **Enable HTTPS** everywhere
2. **Set proper CORS origins** (no wildcards)
3. **Use environment-specific Supabase keys**
4. **Configure Redis persistence**
5. **Set up monitoring** (e.g., Sentry, LogRocket)
6. **Configure and test TURN**; the current WebRTC configuration has STUN only
7. **Plan abuse prevention, age assurance, and moderation** before public launch
8. **Coordinate Socket.IO matching state** before running multiple server instances

## Troubleshooting

### "Cannot connect to Redis"
- Ensure Redis is running: `redis-cli ping` should return `PONG`
- Check Redis URL in `.env`

### "Database connection failed"
- Verify Supabase credentials
- Check if schema was run successfully
- Ensure network allows Supabase connections

### "Socket connection failed"
- Check if backend server is running
- Verify SOCKET_URL in frontend `.env`
- Check CORS settings in backend

### "WebRTC video not working"
- Ensure HTTPS in production (required for camera/mic)
- Check browser permissions
- Test with different browsers

## Feature Status

The current verified implementation and known gaps are listed in [FEATURES.md](./FEATURES.md). This project intentionally has no rate limiting, so do not expose it publicly without an abuse-protection plan.

## Architecture Overview

```
┌─────────────────┐
│   React Client  │
│   (Vite + TC)   │
└────────┬────────┘
         │
    HTTP + WS
         │
┌────────▼────────┐     ┌──────────┐
│  Express + IO   │────▶│  Redis   │
│   (Node.js)     │     │ (Cache)  │
└────────┬────────┘     └──────────┘
         │
         │
┌────────▼────────┐
│    Supabase     │
│  (PostgreSQL)   │
│   + Storage     │
└─────────────────┘
```

## Next Steps

1. Add email service (SendGrid, Resend) for password recovery
2. Implement report/moderation system
3. Add AI-powered content moderation
4. Create mobile apps (React Native)
5. Add group video calls
6. Implement end-to-end encryption
7. Add video call recording
8. Create admin dashboard

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review server/client logs
3. Verify all environment variables
4. Test Redis and Supabase connections independently

---

Built with ❤️ - Happy coding!
