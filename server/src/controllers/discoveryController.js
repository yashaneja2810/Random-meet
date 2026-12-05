import { supabase } from '../config/database.js';
import { skipCooldown, onlineUsers } from '../config/redis.js';

// Get next random user for discovery
export const getNextUser = async (req, res) => {
  try {
    const userId = req.user.id;
    if (!req.user.profile_image_url) {
      return res.status(403).json({
        code: 'PROFILE_PHOTO_REQUIRED',
        error: 'Take and save a profile photo before discovering people.'
      });
    }

    // Get users in skip cooldown
    const skipKeys = await supabase
      .from('user_interactions')
      .select('target_user_id')
      .eq('user_id', userId)
      .eq('interaction_type', 'skip')
      .gte('created_at', new Date(Date.now() - 3 * 60 * 1000).toISOString());

    const skippedUserIds = skipKeys.data?.map(s => s.target_user_id) || [];

    // Combine exclusions (only skip cooldown, not friends)
    const excludeIds = [...skippedUserIds, userId];

    // Get ONLY online users from Redis (this is the source of truth)
    const onlineUserIds = await onlineUsers.getAllOnline();
    
    if (!onlineUserIds || onlineUserIds.length === 0) {
      return res.status(404).json({ error: 'No users available' });
    }
    
    const availableOnlineUsers = onlineUserIds.filter(id => !excludeIds.includes(id));

    if (availableOnlineUsers.length === 0) {
      return res.status(404).json({ error: 'No users available' });
    }

    // Pick random online user
    const randomId = availableOnlineUsers[Math.floor(Math.random() * availableOnlineUsers.length)];

    const { data: randomUser, error } = await supabase
      .from('users')
      .select('id, username, profile_image_url, bio, is_online, created_at')
      .eq('id', randomId)
      .single();

    if (error || !randomUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Mark as online (from Redis)
    randomUser.is_online = true;

    res.json({ user: randomUser });
  } catch (error) {
    console.error('Get next user error:', error);
    res.status(500).json({ error: 'Failed to fetch next user' });
  }
};

// Skip user
export const skipUser = async (req, res) => {
  try {
    const { skippedUserId } = req.body;
    const userId = req.user.id;

    if (skippedUserId === userId) {
      return res.status(400).json({ error: 'Cannot skip yourself' });
    }

    // Add skip interaction to database
    await supabase
      .from('user_interactions')
      .insert([{
        user_id: userId,
        target_user_id: skippedUserId,
        interaction_type: 'skip'
      }]);

    // Add to Redis cooldown
    await skipCooldown.addSkip(userId, skippedUserId);

    res.json({ 
      message: 'User skipped',
      cooldownMinutes: parseInt(process.env.SKIP_COOLDOWN_MINUTES) || 3
    });
  } catch (error) {
    console.error('Skip user error:', error);
    res.status(500).json({ error: 'Failed to skip user' });
  }
};

// Like/Interest in user
export const likeUser = async (req, res) => {
  try {
    const { likedUserId } = req.body;
    const userId = req.user.id;

    if (likedUserId === userId) {
      return res.status(400).json({ error: 'Cannot like yourself' });
    }

    // Check if user exists
    const { data: likedUser, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('id', likedUserId)
      .single();

    if (userError || !likedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Add like interaction
    await supabase
      .from('user_interactions')
      .insert([{
        user_id: userId,
        target_user_id: likedUserId,
        interaction_type: 'like'
      }]);

    res.json({ message: 'User liked' });
  } catch (error) {
    console.error('Like user error:', error);
    res.status(500).json({ error: 'Failed to like user' });
  }
};

// Block user
export const blockUser = async (req, res) => {
  try {
    const { blockedUserId } = req.body;
    const userId = req.user.id;

    if (blockedUserId === userId) {
      return res.status(400).json({ error: 'Cannot block yourself' });
    }

    // Add block interaction
    await supabase
      .from('user_interactions')
      .insert([{
        user_id: userId,
        target_user_id: blockedUserId,
        interaction_type: 'block'
      }]);

    // Update or create blocked friendship status
    const { data: existing } = await supabase
      .from('friends')
      .select('id')
      .eq('user_id', userId)
      .eq('friend_id', blockedUserId)
      .single();

    if (existing) {
      await supabase
        .from('friends')
        .update({ status: 'blocked' })
        .eq('id', existing.id);
    } else {
      await supabase
        .from('friends')
        .insert([{
          user_id: userId,
          friend_id: blockedUserId,
          status: 'blocked'
        }]);
    }

    res.json({ message: 'User blocked' });
  } catch (error) {
    console.error('Block user error:', error);
    res.status(500).json({ error: 'Failed to block user' });
  }
};

// Get discovery stats
export const getDiscoveryStats = async (req, res) => {
  try {
    const onlineCount = await onlineUsers.getOnlineCount();
    const queue = global.io?.of('/').adapter.rooms.get('matching-queue');
    const queueSize = queue ? queue.size : 0;

    res.json({
      stats: {
        onlineUsers: onlineCount,
        queueSize: queueSize
      }
    });
  } catch (error) {
    console.error('Get discovery stats error:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
};
