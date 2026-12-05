import { supabase } from '../config/database.js';
import { onlineUsers } from '../config/redis.js';

// Get current user profile
export const getProfile = async (req, res) => {
  try {
    res.json({ user: req.user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

// Get user by ID
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, profile_image_url, bio, is_online, created_at')
      .eq('id', id)
      .single();

    if (error || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check real-time online status from Redis
    const isOnline = await onlineUsers.isOnline(id);
    user.is_online = isOnline;

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
};

// Update user profile
export const updateProfile = async (req, res) => {
  try {
    const { username, bio } = req.body;
    const userId = req.user.id;

    const updates = {};
    
    if (username && username !== req.user.username) {
      // Check if username is taken
      const { data: existingUser } = await supabase
        .from('users')
        .select('username')
        .eq('username', username)
        .neq('id', userId)
        .single();

      if (existingUser) {
        return res.status(409).json({ error: 'Username already taken' });
      }
      
      updates.username = username;
    }

    if (bio !== undefined) {
      updates.bio = bio;
    }

    if (Object.keys(updates).length === 0) {
      return res.json({ 
        message: 'No changes made',
        user: req.user 
      });
    }

    updates.updated_at = new Date().toISOString();

    const { data: updatedUser, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select('id, username, email, profile_image_url, bio, is_online, created_at')
      .single();

    if (error) {
      console.error('Update profile error:', error);
      return res.status(500).json({ error: 'Failed to update profile' });
    }

    res.json({ 
      message: 'Profile updated successfully',
      user: updatedUser 
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// Upload profile image
export const uploadProfileImage = async (req, res) => {
  try {
    const { imageData, fileName } = req.body;
    const userId = req.user.id;

    if (!imageData || !fileName) {
      return res.status(400).json({ error: 'Image data and filename required' });
    }

    // Decode base64 image
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Check file size (5MB limit)
    const maxSize = (parseInt(process.env.MAX_PROFILE_IMAGE_SIZE_MB) || 5) * 1024 * 1024;
    if (buffer.length > maxSize) {
      return res.status(400).json({ 
        error: `Image size must be less than ${process.env.MAX_PROFILE_IMAGE_SIZE_MB || 5}MB` 
      });
    }

    // Delete old image if exists
    const { data: oldUser } = await supabase
      .from('users')
      .select('profile_image_url')
      .eq('id', userId)
      .single();

    if (oldUser?.profile_image_url) {
      const oldPath = oldUser.profile_image_url.split('/').slice(-2).join('/');
      await supabase.storage
        .from('profile-images')
        .remove([oldPath]);
    }

    // Upload new image
    const filePath = `${userId}/${Date.now()}-${fileName}`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('profile-images')
      .upload(filePath, buffer, {
        contentType: `image/${fileName.split('.').pop()}`,
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return res.status(500).json({ error: 'Failed to upload image' });
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('profile-images')
      .getPublicUrl(filePath);

    // Update user profile
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update({ profile_image_url: publicUrl })
      .eq('id', userId)
      .select('id, username, email, profile_image_url, bio, is_online, created_at')
      .single();

    if (updateError) {
      console.error('Profile update error:', updateError);
      return res.status(500).json({ error: 'Failed to update profile' });
    }

    res.json({ 
      message: 'Profile image uploaded successfully',
      user: updatedUser 
    });
  } catch (error) {
    console.error('Upload profile image error:', error);
    res.status(500).json({ error: 'Failed to upload image' });
  }
};

// Search users by username
export const searchUsers = async (req, res) => {
  try {
    const { q, limit = 20 } = req.query;
    const userId = req.user.id;

    const { data: users, error } = await supabase
      .from('users')
      .select('id, username, profile_image_url, bio, is_online')
      .ilike('username', `%${q}%`)
      .neq('id', userId)
      .limit(parseInt(limit));

    if (error) {
      console.error('Search error:', error);
      return res.status(500).json({ error: 'Search failed' });
    }

    const { data: relationships, error: relationshipError } = await supabase
      .from('friends')
      .select('user_id, friend_id, status')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

    if (relationshipError) {
      console.error('Search relationship lookup error:', relationshipError);
      return res.status(500).json({ error: 'Search failed' });
    }

    const relationshipStatus = new Map();
    for (const relationship of relationships) {
      const otherUserId = relationship.user_id === userId
        ? relationship.friend_id
        : relationship.user_id;
      const currentStatus = relationshipStatus.get(otherUserId);
      if (
        relationship.status === 'blocked' ||
        (!currentStatus && relationship.status === 'accepted') ||
        (!currentStatus && relationship.status === 'pending')
      ) {
        relationshipStatus.set(otherUserId, relationship.status);
      } else if (currentStatus === 'pending' && relationship.status === 'accepted') {
        relationshipStatus.set(otherUserId, 'accepted');
      }
    }

    // Enhance with real-time online status
    const enhancedUsers = await Promise.all(
      users.map(async (user) => {
        const isOnline = await onlineUsers.isOnline(user.id);
        return {
          ...user,
          is_online: isOnline,
          friendshipStatus: relationshipStatus.get(user.id) || 'none',
        };
      })
    );

    res.json({ users: enhancedUsers });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Search failed' });
  }
};

// Get user statistics
export const getUserStats = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get friends count
    const { count: friendsCount } = await supabase
      .from('friends')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'accepted');

    // Get total calls
    const { count: callsCount } = await supabase
      .from('call_history')
      .select('*', { count: 'exact', head: true })
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);

    // Get pending friend requests
    const { count: pendingRequests } = await supabase
      .from('friends')
      .select('*', { count: 'exact', head: true })
      .eq('friend_id', userId)
      .eq('status', 'pending');

    res.json({
      stats: {
        friendsCount: friendsCount || 0,
        callsCount: callsCount || 0,
        pendingRequests: pendingRequests || 0
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
};
