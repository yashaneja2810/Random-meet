# Deployment Guide

> **Do not treat this guide as production approval.** The current app has no rate limiting, no TURN configuration, no moderation/age-safety workflow, and an in-process matching queue. Resolve those service risks and test the complete deployment before making it public.

## Deployment Readiness Checklist

### Pre-Deployment

- [ ] Environment variables configured
- [ ] Database schema deployed
- [ ] Redis instance provisioned
- [ ] SSL certificates obtained
- [ ] Domain names configured
- [ ] Supabase storage buckets created
- [ ] Error tracking setup (Sentry, LogRocket)
- [ ] Analytics configured
- [ ] Abuse prevention and moderation plan reviewed
- [ ] TURN configured and tested from restrictive networks
- [ ] Shared Socket.IO adapter and matching coordination tested for multi-instance deployments

## Backend Deployment

### Option 1: Railway.app (Recommended)

1. **Create Railway Project**
```bash
npm install -g @railway/cli
railway login
railway init
```

2. **Add Redis Plugin**
- Go to Railway dashboard
- Add Redis plugin to your project
- Copy connection URL

3. **Configure Environment**
```env
NODE_ENV=production
PORT=5000
REDIS_URL=redis://[railway-redis-url]
# ... other variables
```

4. **Deploy**
```bash
railway up
```

### Option 2: Render.com

1. Create new Web Service
2. Connect GitHub repository
3. Build Command: `cd server && npm install`
4. Start Command: `cd server && npm start`
5. Add Redis instance from Render
6. Configure environment variables

### Option 3: DigitalOcean App Platform

1. Create new app from GitHub
2. Configure build settings:
   - Build Command: `cd server && npm install && npm run build`
   - Run Command: `cd server && npm start`
3. Add managed Redis database
4. Set environment variables

### Option 4: AWS (EC2 + ElastiCache)

**EC2 Setup:**
```bash
# SSH into EC2
ssh -i key.pem ubuntu@your-ec2-ip

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2
sudo npm install -g pm2

# Clone repository
git clone your-repo
cd server
npm install

# Start with PM2
pm2 start src/index.js --name random-meet-api
pm2 startup
pm2 save
```

**ElastiCache Redis:**
- Create ElastiCache cluster
- Get endpoint URL
- Update REDIS_URL in environment

**Load Balancer:**
- Create Application Load Balancer
- Configure health checks on `/health`
- Add EC2 instances to target group

## Frontend Deployment

### Option 1: Vercel (Recommended)

1. **Install Vercel CLI**
```bash
npm install -g vercel
```

2. **Deploy**
```bash
cd client
vercel
```

3. **Configure Environment**
- Add all `VITE_*` variables in Vercel dashboard
- Set production URLs

### Option 2: Netlify

1. Connect GitHub repository
2. Build settings:
   - Base directory: `client`
   - Build command: `npm run build`
   - Publish directory: `client/dist`
3. Add environment variables
4. Enable automatic deployments

### Option 3: Cloudflare Pages

1. Connect GitHub repository
2. Build configuration:
   - Build command: `cd client && npm run build`
   - Output directory: `client/dist`
3. Add environment variables
4. Configure custom domain

## Database (Supabase)

### Production Setup

1. **Create Production Project**
   - Go to Supabase dashboard
   - Create new project
   - Choose region closest to users

2. **Run Schema**
   - Copy `server/database/schema.sql`
   - Run in SQL Editor

3. **Configure Storage**
   - Bucket already created by schema
   - Verify storage policies
   - Set up CDN if needed

4. **Enable Connection Pooling**
   - Use pooler URL for server connections
   - Configure max connections

5. **Backups**
   - Enable automatic backups
   - Configure retention policy

## Redis (Production)

### Option 1: Upstash (Serverless)

1. Create account at upstash.com
2. Create Redis database
3. Copy connection URL
4. Use in production environment

### Option 2: Redis Cloud

1. Create account at redis.com
2. Create subscription
3. Configure memory and region
4. Get connection details

### Option 3: AWS ElastiCache

1. Create cluster
2. Configure security groups
3. Enable encryption
4. Get endpoint URL

## Environment Variables

### Backend (.env)
```env
NODE_ENV=production
PORT=5000

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_production_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_production_service_key

# Redis
REDIS_URL=redis://production-redis-url

# JWT
JWT_SECRET=super_secure_random_string_min_32_chars
JWT_EXPIRES_IN=7d

# CORS
CLIENT_URL=https://yourdomain.com

# App Config
SKIP_COOLDOWN_MINUTES=3
MAX_PROFILE_IMAGE_SIZE_MB=5
```

### Frontend (.env)
```env
VITE_API_URL=https://api.yourdomain.com
VITE_SOCKET_URL=https://api.yourdomain.com
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_production_anon_key
```

## SSL/TLS Configuration

### Backend (Express)
Most platforms handle SSL automatically. For manual setup:

```javascript
import https from 'https';
import fs from 'fs';

const options = {
  key: fs.readFileSync('private-key.pem'),
  cert: fs.readFileSync('certificate.pem')
};

https.createServer(options, app).listen(443);
```

### Force HTTPS
```javascript
app.use((req, res, next) => {
  if (req.header('x-forwarded-proto') !== 'https') {
    res.redirect(`https://${req.header('host')}${req.url}`);
  } else {
    next();
  }
});
```

## Domain Configuration

### DNS Records
```
Type    Name    Value                   TTL
A       @       your-server-ip          3600
A       www     your-server-ip          3600
CNAME   api     your-backend-url        3600
```

### CORS Update
```javascript
app.use(cors({
  origin: ['https://yourdomain.com', 'https://www.yourdomain.com'],
  credentials: true
}));
```

## Monitoring & Logging

### Error Tracking (Sentry)

**Backend:**
```bash
npm install @sentry/node
```

```javascript
import * as Sentry from "@sentry/node";

Sentry.init({
  dsn: "your-sentry-dsn",
  environment: process.env.NODE_ENV,
});
```

**Frontend:**
```bash
npm install @sentry/react
```

```javascript
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: "your-sentry-dsn",
  environment: import.meta.env.MODE,
});
```

### Logging
```bash
npm install winston
```

```javascript
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});
```

## Performance Optimization

### CDN Setup
1. Configure Cloudflare or similar CDN
2. Cache static assets
3. Enable Brotli compression
4. Configure caching rules

### Image Optimization
- Use Supabase image transformations
- Implement lazy loading
- Compress uploads before storage
- Serve WebP format when supported

### Database Optimization
```sql
-- Add missing indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_custom ON table_name(column);

-- Analyze query performance
EXPLAIN ANALYZE SELECT ...;

-- Vacuum database
VACUUM ANALYZE;
```

### Redis Optimization
```javascript
// Connection pooling
const redis = new Redis({
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});
```

## Scaling Strategy

### Horizontal Scaling

1. **Multiple Server Instances**
   - Use PM2 cluster mode or container orchestration
   - Load balancer distributes traffic
   - Redis stores shared state

2. **Socket.io Scaling**
```bash
npm install @socket.io/redis-adapter
```

```javascript
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();

await Promise.all([pubClient.connect(), subClient.connect()]);

io.adapter(createAdapter(pubClient, subClient));
```

3. **Database Connection Pooling**
```javascript
// Use Supabase connection pooler URL
const supabase = createClient(poolerUrl, key);
```

### Vertical Scaling
- Increase server CPU/RAM
- Upgrade database tier
- Increase Redis memory

## Backup & Recovery

### Database Backups
```bash
# Supabase handles this automatically
# Download manual backup:
pg_dump -h your-db-url -U postgres -d postgres > backup.sql
```

### Redis Persistence
```bash
# Configure Redis to save snapshots
save 900 1
save 300 10
save 60 10000
```

### Code Backups
- Use Git version control
- Tag releases
- Keep deployment history

## Security Hardening

### Production Checklist
- [ ] Change default passwords
- [ ] Rotate JWT secrets regularly
- [ ] Enable CORS only for your domain
- [ ] Use environment variables (never commit secrets)
- [ ] Rate limiting is currently absent by request; understand the abuse and availability risks before deployment
- [ ] Use HTTPS everywhere
- [ ] Configure security headers (Helmet)
- [ ] Enable Supabase RLS
- [ ] Regular dependency updates
- [ ] Implement IP whitelisting for admin routes

### Helmet Configuration
```javascript
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
```

## Health Checks

### Backend Health Endpoint
```javascript
app.get('/health', async (req, res) => {
  const health = {
    uptime: process.uptime(),
    timestamp: Date.now(),
    database: 'unknown',
    redis: 'unknown',
  };

  try {
    await supabase.from('users').select('count').limit(1);
    health.database = 'connected';
  } catch (error) {
    health.database = 'disconnected';
  }

  try {
    await redis.ping();
    health.redis = 'connected';
  } catch (error) {
    health.redis = 'disconnected';
  }

  const statusCode = 
    health.database === 'connected' && health.redis === 'connected' 
      ? 200 
      : 503;

  res.status(statusCode).json(health);
});
```

## Rollback Strategy

1. **Tag releases:**
```bash
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0
```

2. **Quick rollback:**
```bash
# Railway
railway rollback

# PM2
pm2 reload all --update-env

# Manual
git checkout v1.0.0
npm install
pm2 restart all
```

## Post-Deployment

### Testing
- [ ] User registration works
- [ ] Login/logout works
- [ ] Profile upload works
- [ ] Discovery system works
- [ ] Skip cooldown functions
- [ ] Friend requests work
- [ ] Messaging works
- [ ] Video calls connect
- [ ] Socket.io reconnects properly

### Monitoring
- [ ] Check error logs
- [ ] Monitor response times
- [ ] Watch server resources
- [ ] Track user metrics
- [ ] Monitor database performance

---

**Production URL Structure:**
- Frontend: https://yourdomain.com
- Backend API: https://api.yourdomain.com
- Supabase: https://your-project.supabase.co
