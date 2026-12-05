import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

// Redis client for caching and session management
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
if (process.env.NODE_ENV === 'production' && !process.env.REDIS_URL) {
  throw new Error('REDIS_URL is required in production');
}

const redis = new Redis(redisUrl, {
  password: process.env.REDIS_PASSWORD || undefined,
  retryStrategy(times) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false
});

redis.on('connect', () => {
  console.log('✅ Redis connected');
});

redis.on('error', (err) => {
  console.error('❌ Redis error:', err.message);
});

redis.on('ready', () => {
  console.log('✅ Redis ready');
});

// Helper functions for skip cooldown management
export const skipCooldown = {
  // Add a skip record (3 minute cooldown)
  async addSkip(userId, skippedUserId) {
    const key = `skip:${userId}:${skippedUserId}`;
    const cooldownMinutes = parseInt(process.env.SKIP_COOLDOWN_MINUTES) || 3;
    await redis.setex(key, cooldownMinutes * 60, '1');
  },

  async addPairSkip(userId, skippedUserId, cooldownSeconds) {
    const keys = [
      `skip:${userId}:${skippedUserId}`,
      `skip:${skippedUserId}:${userId}`
    ];
    await Promise.all(keys.map((key) => redis.setex(key, cooldownSeconds, '1')));
  },

  // Check if user is in cooldown for another user
  async isInCooldown(userId, targetUserId) {
    const key = `skip:${userId}:${targetUserId}`;
    const exists = await redis.exists(key);
    return exists === 1;
  },

  // Get remaining cooldown time in seconds
  async getRemainingTime(userId, targetUserId) {
    const key = `skip:${userId}:${targetUserId}`;
    return await redis.ttl(key);
  }
};

// Helper functions for online user management
export const onlineUsers = {
  // Add user to online set
  async setOnline(userId, socketId) {
    await redis.hset('online_users', userId, socketId);
    await redis.sadd('online_set', userId);
  },

  // Remove user from online set
  async setOffline(userId, socketId) {
    const currentSocketId = await redis.hget('online_users', userId);
    if (currentSocketId === socketId) {
      await redis.hdel('online_users', userId);
      await redis.srem('online_set', userId);
    }
  },

  // Get socket ID for user
  async getSocketId(userId) {
    return await redis.hget('online_users', userId);
  },

  // Check if user is online
  async isOnline(userId) {
    return await redis.sismember('online_set', userId);
  },

  // Get all online users
  async getAllOnline() {
    return await redis.smembers('online_set');
  },

  // Get count of online users
  async getOnlineCount() {
    return await redis.scard('online_set');
  }
};

// Helper functions for active calls
export const activeCalls = {
  // Store active call
  async setCall(callId, callData) {
    await redis.hset('active_calls', callId, JSON.stringify(callData));
  },

  // Get call data
  async getCall(callId) {
    const data = await redis.hget('active_calls', callId);
    return data ? JSON.parse(data) : null;
  },

  async markReady(callId, userId) {
    const updatedCall = await redis.eval(
      `
        local raw = redis.call('HGET', KEYS[1], ARGV[1])
        if not raw then return nil end

        local callData = cjson.decode(raw)
        if callData.status == 'ended' then return nil end

        local isParticipant = false
        for _, participantId in ipairs(callData.participants or {}) do
          if participantId == ARGV[2] then
            isParticipant = true
            break
          end
        end
        if not isParticipant then return nil end

        callData.readyUserIds = callData.readyUserIds or {}
        local isAlreadyReady = false
        for _, readyUserId in ipairs(callData.readyUserIds) do
          if readyUserId == ARGV[2] then
            isAlreadyReady = true
            break
          end
        end
        if not isAlreadyReady then
          table.insert(callData.readyUserIds, ARGV[2])
        end

        if #callData.readyUserIds == 2 then
          callData.status = 'active'
        end

        redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(callData))
        return cjson.encode(callData)
      `,
      1,
      'active_calls',
      callId,
      userId
    );
    return updatedCall ? JSON.parse(updatedCall) : null;
  },

  async updateMediaState(callId, userId, mediaState) {
    const updatedCall = await redis.eval(
      `
        local raw = redis.call('HGET', KEYS[1], ARGV[1])
        if not raw then return nil end

        local callData = cjson.decode(raw)
        if callData.status == 'ended' then return nil end

        local isParticipant = false
        for _, participantId in ipairs(callData.participants or {}) do
          if participantId == ARGV[2] then
            isParticipant = true
            break
          end
        end
        if not isParticipant then return nil end

        callData.mediaStates = callData.mediaStates or {}
        callData.mediaStates[ARGV[2]] = cjson.decode(ARGV[3])
        redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(callData))
        return cjson.encode(callData)
      `,
      1,
      'active_calls',
      callId,
      userId,
      JSON.stringify(mediaState)
    );
    return updatedCall ? JSON.parse(updatedCall) : null;
  },

  // Remove call
  async removeCall(callId) {
    await redis.hdel('active_calls', callId);
  },

  // Get all active calls
  async getAllCalls() {
    const calls = await redis.hgetall('active_calls');
    return Object.entries(calls).map(([id, data]) => ({
      id,
      ...JSON.parse(data)
    }));
  }
};

// Session management
export const sessions = {
  // Store user session
  async set(sessionId, userId, expiresIn = 7 * 24 * 60 * 60) {
    await redis.setex(`session:${sessionId}`, expiresIn, userId);
  },

  // Get user from session
  async get(sessionId) {
    return await redis.get(`session:${sessionId}`);
  },

  // Delete session
  async delete(sessionId) {
    await redis.del(`session:${sessionId}`);
  },

  // Extend session
  async extend(sessionId, expiresIn = 7 * 24 * 60 * 60) {
    await redis.expire(`session:${sessionId}`, expiresIn);
  }
};

export default redis;
